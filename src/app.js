// Wires everything together: video source -> features -> classifier ->
// detector -> the three modes (calibrate, practise, read).

import { SENAS, NEUTRAL, getSena } from './senas.js';
import { toFeatures, FEATURE_NAMES, HEAD_FEATURES, FEATURE_MIN_STD } from './features.js';
import { SenaClassifier } from './classifier.js';
import { SenaDetector } from './detector.js';
import { PracticeSession } from './practice.js';
import { readHand } from './reading.js';
import { cardFor, suitSVG } from './cards.js';
import { tallySVG } from './anotador.js';
import { t, setLang, getLang, translatePage, pick } from './i18n.js';
import { DemoSource } from './demo.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const COUNTDOWN_MS = 2400; // "3, 2, 1"
const CAPTURE_MS = 1700; // how long each seña is recorded
const SETTLE_MS = 300; // skip the first frames while the face gets into position
const MAX_SAMPLES = 45; // per seña
const PRACTICE_MS = 4500;
const FEEDBACK_MS = 1100;
const PAD = SENAS.filter((s) => s.id !== NEUTRAL);

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: fine */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
const calKey = (kind) => `senometro.calibration.v2.${kind}`;
const newClassifier = () => new SenaClassifier({ minStd: FEATURE_MIN_STD });

const state = {
  kind: 'camera',
  source: null,
  clf: newClassifier(),
  detector: new SenaDetector(),
  tab: 'calibrate',
  rec: null,
  queue: [],
  nextTimer: null,
  practice: null,
  round: null,
  roundTimer: null,
  lastSummary: null,
  hand: [],
  startMsg: { key: 'startNote', error: false },
  lastBars: 0,
};

// ---------- calibration storage ----------

function loadCalibration(kind) {
  try {
    const saved = store.get(calKey(kind));
    state.clf = saved ? SenaClassifier.fromJSON(JSON.parse(saved)) : newClassifier();
    if (state.clf.samples.length && state.clf.samples[0].x.length !== FEATURE_NAMES.length) state.clf = newClassifier();
  } catch {
    state.clf = newClassifier();
  }
  if (state.clf.ready) state.clf.fit();
}

function saveCalibration() {
  if (state.clf.ready) state.clf.fit();
  if (state.clf.samples.length) store.set(calKey(state.kind), JSON.stringify(state.clf));
  else store.del(calKey(state.kind));
}

// ---------- sources ----------

function stopSource() {
  cancelRecording();
  stopPractice();
  state.source?.stop();
  state.source = null;
  state.detector.reset();
}

function useSource(kind) {
  stopSource();
  state.kind = kind;
  loadCalibration(kind);
  for (const b of document.querySelectorAll('[data-source]')) b.setAttribute('aria-pressed', String(b.dataset.source === kind));
  const demo = kind === 'demo';
  $('demoFace').hidden = !demo;
  $('video').hidden = demo;
  $('demoPad').hidden = !demo;
  $('startOverlay').hidden = demo;
  if (demo) {
    state.source = new DemoSource($('demoFace'));
  } else {
    setStartMsg('startNote');
    $('startBtn').disabled = false;
  }
  calMsg(demo && !state.clf.ready ? t('demoCal') : '');
  renderAll();
}

async function startCamera() {
  $('startBtn').disabled = true;
  try {
    const { createCameraSource } = await import('./camera.js');
    const src = await createCameraSource($('video'), (step) => setStartMsg(step === 'model' ? 'loadingModel' : 'askingCamera'));
    if (state.kind !== 'camera') {
      src.stop();
      return;
    }
    state.source = src;
    $('startOverlay').hidden = true;
    renderAll();
  } catch (err) {
    console.error(err);
    setStartMsg(err.kind === 'camera' ? 'camDenied' : 'modelFailed', true);
    $('startBtn').disabled = false;
  }
}

function setStartMsg(key, error = false) {
  state.startMsg = { key, error };
  $('startMsg').textContent = t(key);
  $('startMsg').classList.toggle('error', error);
  // shuffle the deck while the model loads and the camera starts
  $('startOverlay').classList.toggle('loading', key === 'loadingModel' || key === 'askingCamera');
}

// ---------- main loop ----------

function loop(now) {
  const result = state.source?.detect(now);
  if (result !== undefined && state.source) onFrame(result, now);
  tickRecording(now);
  tickPractice(now);
  requestAnimationFrame(loop);
}

function onFrame(result, now) {
  const x = toFeatures(result);
  const rec = state.rec;
  if (rec?.phase === 'capture' && x && now - rec.phaseStart >= SETTLE_MS) rec.frames.push(x);

  let pred = null;
  if (x && state.clf.ready && !rec) pred = state.clf.predict(x);
  const event = rec ? null : state.detector.push(pred, now);

  renderHud(pred, x, now);
  if (event) onSena(event, now);
}

function onSena(event, now) {
  showFlash(event.label);
  if (state.round && !state.round.judged) judge(event.label, now);
  if (state.tab === 'read') {
    state.hand.push({ label: event.label, at: now });
    renderHand();
  }
}

// ---------- calibration ----------

function startRecording(id) {
  if (!state.source || state.rec) return;
  state.source.release();
  state.rec = { id, phase: 'countdown', phaseStart: performance.now(), frames: [] };
  const s = getSena(id);
  $('recCard').innerHTML = cardFor(id, getLang());
  $('recHow').textContent = pick(s.how);
  $('recName').textContent = pick(s.name);
  $('recOverlay').dataset.phase = 'countdown';
  $('recOverlay').hidden = false;
  renderCalList();
}

function tickRecording(now) {
  const rec = state.rec;
  if (!rec) return;
  const elapsed = now - rec.phaseStart;
  if (rec.phase === 'countdown') {
    const left = Math.max(1, Math.ceil((COUNTDOWN_MS - elapsed) / (COUNTDOWN_MS / 3)));
    $('recPhase').textContent = `${t('calGet')} · ${left}`;
    $('recProgress').style.width = `${Math.min(100, (elapsed / COUNTDOWN_MS) * 100)}%`;
    if (elapsed >= COUNTDOWN_MS) {
      rec.phase = 'capture';
      rec.phaseStart = now;
      $('recOverlay').dataset.phase = 'capture';
      if (rec.id !== NEUTRAL) state.source?.hold(rec.id);
    }
  } else {
    $('recPhase').textContent = t('calNow');
    $('recProgress').style.width = `${Math.min(100, (elapsed / CAPTURE_MS) * 100)}%`;
    if (elapsed >= CAPTURE_MS) finishRecording();
  }
}

function finishRecording() {
  const rec = state.rec;
  state.rec = null;
  state.source?.release();
  $('recOverlay').hidden = true;
  state.detector.reset();

  if (rec.frames.length < 8) {
    state.queue = [];
    calMsg(t('calNoFace'), true);
    renderCalList();
    return;
  }
  state.clf.removeLabel(rec.id);
  for (const x of thin(rec.frames, MAX_SAMPLES)) state.clf.addSample(rec.id, x);
  saveCalibration();

  if (state.queue.length) {
    const next = state.queue.shift();
    state.nextTimer = setTimeout(() => startRecording(next), 600);
  } else {
    calMsg(state.clf.ready ? t('calDone') : '');
  }
  renderAll();
}

function cancelRecording() {
  clearTimeout(state.nextTimer);
  state.queue = [];
  if (state.rec) {
    state.rec = null;
    state.source?.release();
    $('recOverlay').hidden = true;
    state.detector.reset();
  }
  renderCalList();
}

function calibrateAll() {
  state.queue = SENAS.map((s) => s.id);
  calMsg('');
  startRecording(state.queue.shift());
}

function thin(frames, n) {
  if (frames.length <= n) return frames;
  return Array.from({ length: n }, (_, i) => frames[Math.floor((i * frames.length) / n)]);
}

function calMsg(text, error = false) {
  $('calMsg').textContent = text;
  $('calMsg').classList.toggle('error', error);
}

let clearArmed = null;
function clearCalibration() {
  const btn = $('calClear');
  if (!clearArmed) {
    btn.textContent = t('calConfirm');
    btn.classList.add('armed');
    clearArmed = setTimeout(() => {
      clearArmed = null;
      btn.textContent = t('calClear');
      btn.classList.remove('armed');
    }, 3000);
    return;
  }
  clearTimeout(clearArmed);
  clearArmed = null;
  btn.textContent = t('calClear');
  btn.classList.remove('armed');
  state.clf = newClassifier();
  saveCalibration();
  state.detector.reset();
  calMsg('');
  renderAll();
}

function exportCalibration() {
  const blob = new Blob([JSON.stringify(state.clf, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `senometro-${state.kind}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importCalibration(file) {
  try {
    const loaded = SenaClassifier.fromJSON(JSON.parse(await file.text()));
    if (loaded.samples[0]?.x.length !== FEATURE_NAMES.length) throw new Error('old format');
    state.clf = loaded;
    saveCalibration();
    calMsg(t('calLoaded'));
  } catch {
    calMsg(t('calBadFile'), true);
  }
  renderAll();
}

// ---------- practice ----------

function practiceLabels() {
  return state.clf.labels.filter((l) => l !== NEUTRAL);
}

function canPractise() {
  return Boolean(state.clf.counts()[NEUTRAL]) && practiceLabels().length > 0;
}

function startPractice() {
  state.practice = new PracticeSession(practiceLabels(), { rounds: Number($('prRounds').value) });
  state.lastSummary = null;
  $('prSetup').hidden = true;
  $('prResult').hidden = true;
  $('prPlay').hidden = false;
  nextRound();
}

function nextRound() {
  const p = state.practice;
  if (!p) return;
  if (p.done) {
    finishPractice();
    return;
  }
  const target = p.target;
  const s = getSena(target);
  state.detector.reset();
  state.round = { target, start: performance.now(), judged: false };
  $('prCard').innerHTML = cardFor(target, getLang());
  $('prName').textContent = pick(s.name);
  $('prHowText').textContent = $('prHint').checked ? pick(s.how) : '';
  $('prFeedback').textContent = '';
  $('prFeedback').className = 'pr-feedback';
  updateScore(p);
}

function updateScore(p) {
  const { hits } = p.summary();
  $('prScore').textContent = t('prScore', { h: hits, n: p.results.length });
  $('prTally').innerHTML = anotador(hits, p.results.length - hits);
}

/** Truco score pad: Nosotros (hits) and Ellos (misses), in matchsticks. */
function anotador(us, them) {
  return `<div><b>${t('tallyUs')}</b><div class="tallies">${tallySVG(us)}</div></div>
    <div><b>${t('tallyThem')}</b><div class="tallies">${tallySVG(them)}</div></div>`;
}

function tickPractice(now) {
  const r = state.round;
  if (!r || r.judged) return;
  const left = 1 - (now - r.start) / PRACTICE_MS;
  $('prTimer').style.width = `${Math.max(0, left) * 100}%`;
  if (left <= 0) judge(null, now);
}

function judge(label, now) {
  const r = state.round;
  r.judged = true;
  const p = state.practice;
  p.record(label, label ? Math.round(now - r.start) : null);
  const fb = $('prFeedback');
  if (label === r.target) {
    fb.textContent = t('prHit');
    fb.className = 'pr-feedback hit';
  } else {
    fb.textContent = label ? t('prMiss', { x: pick(getSena(label).name) }) : t('prTimeout');
    fb.className = 'pr-feedback miss';
  }
  updateScore(p);
  state.roundTimer = setTimeout(() => {
    state.round = null;
    nextRound();
  }, FEEDBACK_MS);
}

function finishPractice() {
  state.lastSummary = state.practice.summary();
  state.practice = null;
  state.round = null;
  $('prPlay').hidden = true;
  $('prSetup').hidden = false;
  renderPracticeResult();
}

function stopPractice() {
  clearTimeout(state.roundTimer);
  state.practice = null;
  state.round = null;
  $('prPlay').hidden = true;
  $('prSetup').hidden = false;
}

// ---------- rendering ----------

function renderAll() {
  renderCalList();
  renderPad();
  renderPracticeSetup();
  renderPracticeResult();
  renderHand();
}

function renderCalList() {
  const counts = state.clf.counts();
  const busy = !state.source || Boolean(state.rec);
  $('calList').innerHTML = SENAS.map((s) => {
    const n = counts[s.id] ?? 0;
    const cls = ['cal-item', n ? 'done' : '', state.rec?.id === s.id ? 'active' : ''].join(' ');
    return `<li class="${cls}">
      <span class="mini">${cardFor(s.id, getLang())}</span>
      <span class="cal-text"><strong>${esc(pick(s.name))}${s.extra ? `<em class="tag">${t('extra')}</em>` : ''}</strong>
        <span>${esc(pick(s.how))}</span></span>
      <span class="cal-status">${n ? `✓ ${t('calSamples', { n })}` : t('calPending')}</span>
      <button type="button" class="btn small ${n ? 'ghost' : ''}" data-record="${s.id}" ${busy ? 'disabled' : ''}>
        ${n ? t('calRedo') : t('calRecord')}</button>
    </li>`;
  }).join('');
  $('calAll').disabled = busy;
  $('calExport').disabled = !state.clf.samples.length;
}

function renderPad() {
  $('padButtons').innerHTML = PAD.map(
    (s, i) => `<button type="button" class="pad-btn" data-perform="${s.id}"><kbd>${i + 1}</kbd>${esc(pick(s.act))}</button>`,
  ).join('');
}

function renderHud(pred, x, now) {
  $('faceDot').classList.toggle('on', Boolean(x));
  let text;
  if (!x) text = t('noFace');
  else if (!state.clf.ready) text = t('needCalib');
  else if (pred && pred.label === null) text = t('unknown');
  else text = pick(getSena(state.detector.stable)?.name);
  $('liveLabel').textContent = text;
  $('confBar').style.width = `${Math.round((pred?.confidence ?? 0) * 100)}%`;
  if (x && now - state.lastBars > 120) {
    state.lastBars = now;
    renderBars(x);
  }
}

function renderBars(x) {
  const compare = Boolean(state.clf.counts()[NEUTRAL]) && state.clf.ready;
  let rows;
  if (compare) {
    rows = state.clf.deviationFrom(NEUTRAL, x).map((v, i) => ({ name: FEATURE_NAMES[i], v, w: Math.min(1, Math.abs(v) / 8) }));
    rows.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  } else {
    rows = x.slice(0, -HEAD_FEATURES.length).map((v, i) => ({ name: FEATURE_NAMES[i], v, w: v }));
    rows.sort((a, b) => b.v - a.v);
  }
  $('machineNote').textContent = t(compare ? 'machineNote' : 'machineRaw');
  $('bars').innerHTML = rows.slice(0, 7).map((r) => {
    const val = compare ? `${r.v > 0 ? '+' : ''}${r.v.toFixed(1)}σ` : r.v.toFixed(2);
    return `<div class="bar"><span class="bar-name">${humanize(r.name)}</span>
      <span class="bar-track"><i style="width:${(r.w * 100).toFixed(0)}%"></i></span><span class="bar-val">${val}</span></div>`;
  }).join('');
}

function humanize(name) {
  return name.replace(/([A-Z])/g, ' $1').toLowerCase();
}

let flashTimer;
function showFlash(id) {
  const el = $('flash');
  el.innerHTML = `${cardFor(id, getLang())}<span>${esc(pick(getSena(id).name))}</span>`;
  el.hidden = false;
  el.classList.remove('pop');
  void el.offsetWidth; // restart the animation
  el.classList.add('pop');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { el.hidden = true; }, 1600);
}

function renderPracticeSetup() {
  $('prIntro').textContent = t('prIntro', { s: PRACTICE_MS / 1000 });
  $('prStart').disabled = !canPractise() || !state.source;
  $('prMsg').textContent = canPractise() ? '' : t('prNeed');
}

function renderPracticeResult() {
  const sum = state.lastSummary;
  $('prResult').hidden = !sum;
  if (!sum) return;
  const lang = getLang();
  const labels = Object.keys(sum.perLabel).filter((l) => sum.perLabel[l].total > 0);
  const per = labels.map((l) => {
    const { hits, total } = sum.perLabel[l];
    const pct = total ? hits / total : 0;
    return `<div class="per-row"><span class="mini-xs">${cardFor(l, lang)}</span><span>${esc(pick(getSena(l).name))}</span>
      <span class="per-track"><i style="width:${(pct * 100).toFixed(0)}%"></i></span><b>${hits}/${total}</b></div>`;
  }).join('');

  const order = [...SENAS.map((s) => s.id), 'timeout'];
  const seen = new Set();
  for (const row of Object.values(sum.confusion)) for (const k of Object.keys(row)) seen.add(k);
  const cols = order.filter((c) => seen.has(c));
  const colName = (c) => (c === 'timeout' ? t('prTimeoutCol') : pick(getSena(c).name));
  const table = `<div class="scroll"><table class="cm">
    <thead><tr><th scope="col">${t('prCard')}</th>${cols.map((c) => `<th scope="col">${esc(colName(c))}</th>`).join('')}</tr></thead>
    <tbody>${labels.map((l) => `<tr><th scope="row">${esc(pick(getSena(l).name))}</th>${cols.map((c) => {
      const n = sum.confusion[l][c] ?? 0;
      return `<td class="${n ? (c === l ? 'hit' : 'miss') : ''}">${n || ''}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;

  $('prResult').innerHTML = `
    <div class="pr-bigs">
      <div class="pr-big"><strong>${Math.round(sum.accuracy * 100)}%</strong><span>${t('prAccuracy')} · ${t('prScore', { h: sum.hits, n: sum.rounds })}</span></div>
      <div class="pr-big"><strong>${sum.avgMs ? `${(sum.avgMs / 1000).toFixed(1)} s` : '–'}</strong><span>${t('prAvg')}</span></div>
      <div class="anotador">${anotador(sum.hits, sum.rounds - sum.hits)}</div>
    </div>
    <div class="per">${per}</div>
    <h3>${t('prConfusion')}</h3>${table}`;
}

function renderHand() {
  const lang = getLang();
  const h = readHand(state.hand.map((e) => e.label));
  $('hand').innerHTML = [0, 1, 2].map((i) => {
    const id = h.cards[i] ?? null;
    return `<figure class="slot">${cardFor(id, lang)}<figcaption>${id ? esc(pick(getSena(id).name)) : ''}</figcaption></figure>`;
  }).join('');
  $('verdict').textContent = pick(h.verdict);
  $('envidoChip').hidden = !h.envido;
  const t0 = state.hand[0]?.at ?? 0;
  $('rdLog').innerHTML = state.hand.length
    ? state.hand.slice(-12).reverse().map((e) => `<li><span>${((e.at - t0) / 1000).toFixed(1)} s</span>${esc(pick(getSena(e.label).name))}</li>`).join('')
    : `<li class="empty">${t('rdEmpty')}</li>`;
}

// ---------- tabs and language ----------

function setTab(tab) {
  if (state.tab === 'practice' && tab !== 'practice') stopPractice();
  state.tab = tab;
  for (const b of document.querySelectorAll('[data-tab]')) {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  for (const id of ['calibrate', 'practice', 'read']) $(`pane-${id}`).hidden = id !== tab;
  if (tab === 'practice') renderPracticeSetup();
  if (tab === 'read') renderHand();
}

function applyLang(lang) {
  setLang(lang);
  store.set('senometro.lang', lang);
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  translatePage();
  setStartMsg(state.startMsg.key, state.startMsg.error);
  if (state.kind === 'demo' && !state.clf.ready) calMsg(t('demoCal'));
  renderAll();
}

// ---------- events ----------

function bind() {
  for (const b of document.querySelectorAll('[data-source]')) b.addEventListener('click', () => useSource(b.dataset.source));
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => applyLang(b.dataset.lang));
  for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => setTab(b.dataset.tab));
  $('startBtn').addEventListener('click', startCamera);
  $('demoBtn').addEventListener('click', () => useSource('demo'));

  $('calAll').addEventListener('click', calibrateAll);
  $('recCancel').addEventListener('click', cancelRecording);
  $('calList').addEventListener('click', (e) => {
    const id = e.target.closest('[data-record]')?.dataset.record;
    if (id) {
      state.queue = [];
      startRecording(id);
    }
  });
  $('calClear').addEventListener('click', clearCalibration);
  $('calExport').addEventListener('click', exportCalibration);
  $('calImport').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) importCalibration(file);
    e.target.value = '';
  });

  $('prStart').addEventListener('click', startPractice);
  $('rdNew').addEventListener('click', () => {
    state.hand = [];
    renderHand();
  });

  $('padButtons').addEventListener('click', (e) => {
    const id = e.target.closest('[data-perform]')?.dataset.perform;
    if (id && state.kind === 'demo' && !state.rec) state.source?.perform(id);
  });
  document.addEventListener('keydown', (e) => {
    if (state.kind !== 'demo' || state.rec || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, select, textarea')) return;
    const n = Number(e.key);
    if (n >= 1 && n <= PAD.length) state.source?.perform(PAD[n - 1].id);
  });
}

// ---------- start ----------

for (const card of document.querySelectorAll('.tab-card')) card.querySelector('.tc-suit').innerHTML = suitSVG(card.dataset.suit);
const savedLang = store.get('senometro.lang');
const initialLang = savedLang || (navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en');
bind();
setTab('calibrate');
applyLang(initialLang);
useSource(new URLSearchParams(location.search).has('demo') ? 'demo' : 'camera');
requestAnimationFrame(loop);
