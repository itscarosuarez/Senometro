// Demo source: a cartoon face that makes señas on command and produces
// MediaPipe-shaped results, so the whole app works without a webcam.

import { PROFILES, syntheticResult } from './synthetic.js';
import { NEUTRAL } from './senas.js';

const SVG = `
<svg viewBox="0 0 200 220" class="demo-svg" aria-hidden="true">
  <g id="dHead">
    <path d="M42 92 C40 40 160 40 158 92 L160 70 C150 20 50 20 40 70 Z" fill="#2b1d14"/>
    <ellipse cx="100" cy="118" rx="62" ry="76" fill="#e7b98f"/>
    <path d="M40 96 C38 44 162 44 160 96 C150 60 120 48 100 50 C80 48 50 60 40 96 Z" fill="#2b1d14"/>
    <path id="dBrowR" d="M58 84 Q72 76 86 82" stroke="#2b1d14" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path id="dBrowL" d="M114 82 Q128 76 142 84" stroke="#2b1d14" stroke-width="5" fill="none" stroke-linecap="round"/>
    <g id="dEyeR"><ellipse cx="72" cy="102" rx="10" ry="9" fill="#fff"/><circle cx="72" cy="103" r="5" fill="#2b1d14"/></g>
    <g id="dEyeL"><ellipse cx="128" cy="102" rx="10" ry="9" fill="#fff"/><circle cx="128" cy="103" r="5" fill="#2b1d14"/></g>
    <path id="dLidR" d="M60 102 Q72 108 84 102" stroke="#2b1d14" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path id="dLidL" d="M116 102 Q128 108 140 102" stroke="#2b1d14" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M100 108 Q94 128 100 134 Q104 136 108 133" stroke="#b9805a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g id="dMouth"></g>
  </g>
</svg>`;

const lerp = (a, b, k) => a + (b - a) * k;

export class DemoSource {
  constructor(container) {
    this.kind = 'demo';
    container.innerHTML = SVG;
    this.el = Object.fromEntries(
      ['dHead', 'dBrowR', 'dBrowL', 'dEyeR', 'dEyeL', 'dLidR', 'dLidL', 'dMouth'].map((id) => [id, container.querySelector(`#${id}`)]),
    );
    this.pose = NEUTRAL;
    this.target = 0;
    this.mix = 0;
    this.timer = null;
    this.lastFrame = 0;
    this.blinkUntil = 0;
    this.nextBlink = performance.now() + 2500;
    this.draw({});
  }

  /** Make a seña and keep it until release(). */
  hold(id) {
    clearTimeout(this.timer);
    if (id !== this.pose) this.mix = 0;
    this.pose = id;
    this.target = 1;
  }

  release() {
    clearTimeout(this.timer);
    this.target = 0;
  }

  /** Make a seña for a moment, like a person would. */
  perform(id, ms = 1100) {
    this.hold(id);
    this.timer = setTimeout(() => this.release(), ms);
  }

  detect(now) {
    // ~30 frames per second, like a webcam
    if (now - this.lastFrame < 33) return undefined;
    this.lastFrame = now;
    this.mix += (this.target - this.mix) * 0.35;
    if (this.target === 0 && this.mix < 0.03) {
      this.mix = 0;
      this.pose = NEUTRAL;
    }

    // Natural blinks now and then, to show the detector ignores them.
    let pose = this.pose;
    let mix = this.mix;
    if (now > this.nextBlink && this.pose === NEUTRAL) {
      this.blinkUntil = now + 120;
      this.nextBlink = now + 2500 + Math.random() * 3000;
    }
    if (now < this.blinkUntil && this.pose === NEUTRAL) {
      pose = 'nada';
      mix = 1;
    }

    this.draw(scaled(pose, mix));
    return syntheticResult(pose, { mix });
  }

  draw(p) {
    const g = (k) => p[k] ?? 0;
    const { el } = this;
    const brow = (g('browInnerUp') + g('browOuterUpLeft') + g('browOuterUpRight')) / 3;
    const lift = -18 * brow;
    el.dBrowR.setAttribute('transform', `translate(0 ${lift})`);
    el.dBrowL.setAttribute('transform', `translate(0 ${lift})`);

    // The cartoon faces you: its left eye is on your right.
    const closedL = g('eyeBlinkLeft') > 0.5;
    const closedR = g('eyeBlinkRight') > 0.5;
    el.dEyeL.style.display = closedL ? 'none' : '';
    el.dLidL.style.display = closedL ? '' : 'none';
    el.dEyeR.style.display = closedR ? 'none' : '';
    el.dLidR.style.display = closedR ? '' : 'none';

    // Mouth: shift (its right = your left), open, pucker, bite.
    const shift = -26 * (g('mouthRight') - g('mouthLeft'));
    const open = g('jawOpen');
    const pucker = g('mouthPucker');
    const bite = g('mouthRollLower');
    const cx = 100 + shift;
    let mouth;
    if (pucker > 0.4) {
      const r = lerp(10, 6, pucker);
      mouth = `<ellipse cx="${cx}" cy="160" rx="${r}" ry="${r * 1.1}" fill="#a8434a"/>
               <ellipse cx="${cx}" cy="160" rx="${r * 0.45}" ry="${r * 0.55}" fill="#5c1d22"/>`;
    } else if (bite > 0.35) {
      mouth = `<path d="M${cx - 22} 156 Q${cx} 150 ${cx + 22} 156" stroke="#a8434a" stroke-width="5" fill="none" stroke-linecap="round"/>
               <rect x="${cx - 14}" y="155" width="28" height="7" rx="2" fill="#fff"/>
               <path d="M${cx - 18} 163 Q${cx} 167 ${cx + 18} 163" stroke="#c98b7c" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    } else if (open > 0.12) {
      const h = 4 + open * 34;
      mouth = `<ellipse cx="${cx}" cy="160" rx="18" ry="${h / 2}" fill="#5c1d22" stroke="#a8434a" stroke-width="4"/>`;
    } else {
      const tilt = shift * 0.35;
      mouth = `<path d="M${cx - 22} ${158 - tilt} Q${cx} ${166} ${cx + 22} ${158 + tilt}" stroke="#a8434a"
               stroke-width="5" fill="none" stroke-linecap="round"/>`;
    }
    el.dMouth.innerHTML = mouth;

    const roll = (g('headRoll') * 180) / Math.PI;
    el.dHead.setAttribute('transform', `rotate(${-roll} 100 120)`);
  }

  stop() {
    clearTimeout(this.timer);
  }
}

/** Noise-free profile values for drawing (the classifier gets noisy ones). */
function scaled(pose, mix) {
  const out = {};
  for (const [k, v] of Object.entries(PROFILES[pose] ?? {})) out[k] = v * mix;
  return out;
}
