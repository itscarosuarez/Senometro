// Spanish-deck cards drawn as SVG strings. Stylised, not copied from any deck.
// Detail for card nerds: Spanish decks mark the suit with gaps ("pintas") in
// the frame line: none for oros, one for copas, two for espadas, three for bastos.

import { getSena } from './senas.js';

const SUIT_COLORS = { oro: '#c98a12', copa: '#c8102e', espada: '#1f4e9c', basto: '#3f7d3a' };
const GAPS = { oro: 0, copa: 1, espada: 2, basto: 3 };

const GLYPHS = {
  oro: `<circle cx="50" cy="50" r="38" fill="#e8b23a" stroke="#8a5a00" stroke-width="4"/>
        <circle cx="50" cy="50" r="25" fill="none" stroke="#8a5a00" stroke-width="3"/>
        <circle cx="50" cy="50" r="8" fill="#c8102e"/>`,
  copa: `<path d="M24 20 H76 C76 50 64 60 50 60 C36 60 24 50 24 20 Z" fill="#c8102e" stroke="#7a0a1c" stroke-width="3"/>
         <ellipse cx="50" cy="20" rx="26" ry="5" fill="#e8b23a" stroke="#7a0a1c" stroke-width="2"/>
         <rect x="45" y="60" width="10" height="18" fill="#c8102e" stroke="#7a0a1c" stroke-width="2"/>
         <path d="M30 90 H70 L63 78 H37 Z" fill="#e8b23a" stroke="#7a0a1c" stroke-width="2"/>`,
  espada: `<path d="M50 4 L58 16 L58 68 L42 68 L42 16 Z" fill="#d7dee8" stroke="#1f3f7a" stroke-width="3"/>
           <line x1="50" y1="12" x2="50" y2="64" stroke="#1f3f7a" stroke-width="1.5"/>
           <rect x="26" y="66" width="48" height="8" rx="3" fill="#1f4e9c"/>
           <rect x="45" y="74" width="10" height="14" fill="#8a5a2b"/>
           <circle cx="50" cy="92" r="6" fill="#1f4e9c"/>`,
  basto: `<path d="M40 94 C38 72 33 48 35 26 C36 12 44 4 53 6 C63 8 67 20 65 33 C62 52 59 74 59 94 Z"
                fill="#4f8f45" stroke="#24481f" stroke-width="3"/>
          <circle cx="45" cy="34" r="4" fill="#24481f"/>
          <circle cx="57" cy="52" r="4" fill="#24481f"/>
          <circle cx="47" cy="70" r="4" fill="#24481f"/>`,
};

let uid = 0;

/** Frame line with suit gaps on the top and bottom edges. */
function frame(suit, w, h) {
  const inset = 9;
  const gaps = GAPS[suit] ?? 0;
  const color = SUIT_COLORS[suit] ?? '#555';
  const x0 = inset;
  const x1 = w - inset;
  const sides = `<line x1="${x0}" y1="${inset}" x2="${x0}" y2="${h - inset}"/>
                 <line x1="${x1}" y1="${inset}" x2="${x1}" y2="${h - inset}"/>`;
  const edge = (y) => {
    if (!gaps) return `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>`;
    const gap = 6;
    const seg = (x1 - x0 - gap * gaps) / (gaps + 1);
    let out = '';
    for (let i = 0; i <= gaps; i++) {
      const a = x0 + i * (seg + gap);
      out += `<line x1="${a}" y1="${y}" x2="${a + seg}" y2="${y}"/>`;
    }
    return out;
  };
  return `<g stroke="${color}" stroke-width="2.5" stroke-linecap="round">${sides}${edge(inset)}${edge(h - inset)}</g>`;
}

function face(n, suit) {
  const W = 120;
  const H = 180;
  const color = suit === 'any' ? '#1d1a16' : SUIT_COLORS[suit];
  const center =
    suit === 'any'
      ? ['espada', 'basto', 'oro', 'copa']
          .map((s, i) => `<g transform="translate(${i % 2 ? 62 : 18} ${i < 2 ? 52 : 100}) scale(.4)">${GLYPHS[s]}</g>`)
          .join('')
      : `<g transform="translate(22 52) scale(.76)">${GLYPHS[suit]}</g>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="card-svg" role="img" aria-hidden="true">
    <rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="10" fill="#fbf5e6" stroke="#2b261f" stroke-width="2"/>
    ${suit === 'any' ? '' : frame(suit, W, H)}
    <text x="16" y="34" font-size="24" fill="${color}" class="card-num">${n}</text>
    <text x="${W - 16}" y="${H - 14}" font-size="24" fill="${color}" text-anchor="end" class="card-num"
          transform="rotate(180 ${W - 22} ${H - 22})">${n}</text>
    ${center}
  </svg>`;
}

function back() {
  const id = `bk${++uid}`;
  return `<svg viewBox="0 0 120 180" class="card-svg" role="img" aria-hidden="true">
    <defs><pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="12" height="12" fill="#1f4e9c"/><rect width="6" height="12" fill="#c8102e"/></pattern></defs>
    <rect x="1.5" y="1.5" width="117" height="177" rx="10" fill="#fbf5e6" stroke="#2b261f" stroke-width="2"/>
    <rect x="10" y="10" width="100" height="160" rx="6" fill="url(#${id})"/>
    <circle cx="60" cy="90" r="22" fill="#fbf5e6"/>
    <text x="60" y="99" font-size="26" text-anchor="middle" fill="#2b261f" class="card-num">?</text>
  </svg>`;
}

function token(text) {
  return `<svg viewBox="0 0 120 180" class="card-svg" role="img" aria-hidden="true">
    <circle cx="60" cy="90" r="52" fill="#e8b23a" stroke="#8a5a00" stroke-width="4"/>
    <circle cx="60" cy="90" r="42" fill="none" stroke="#8a5a00" stroke-width="2" stroke-dasharray="4 4"/>
    <text x="60" y="97" font-size="19" text-anchor="middle" fill="#2b261f" class="card-num">${text}</text>
  </svg>`;
}

function blank() {
  return `<svg viewBox="0 0 120 180" class="card-svg" role="img" aria-hidden="true">
    <rect x="3" y="3" width="114" height="174" rx="10" fill="none" stroke="currentColor"
          stroke-opacity=".35" stroke-width="2.5" stroke-dasharray="7 6"/>
  </svg>`;
}

/** Just a suit drawing, for decoration (the mode cards). */
export function suitSVG(suit) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${GLYPHS[suit] ?? ''}</svg>`;
}

/** SVG markup for a seña id (or an empty slot when id is null). */
export function cardFor(id, lang = 'es') {
  if (!id) return blank();
  const s = getSena(id);
  if (!s) return blank();
  if (s.card) return face(s.card.n, s.card.suit);
  if (s.back) return back();
  if (id === 'envido') return token('Envido');
  return token(lang === 'es' ? 'Normal' : 'Neutral');
}
