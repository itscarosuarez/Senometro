// Truco is scored with matchsticks (or beans) in groups of five: the four
// sides of a square, then a diagonal across it. This draws that tally.

const SIZE = 30;
const GAP = 10;
// stick ends inside one square, in the order they're laid down
const STICKS = [
  [3, 3, 27, 3], // top
  [27, 3, 27, 27], // right
  [27, 27, 3, 27], // bottom
  [3, 27, 3, 3], // left
  [5, 25, 25, 5], // the diagonal that closes the group
];

/** SVG markup for a tally of n matchsticks. */
export function tallySVG(n) {
  const count = Math.max(0, Math.floor(n));
  const groups = Math.max(1, Math.ceil(count / 5));
  const width = groups * (SIZE + GAP);
  let sticks = '';
  for (let i = 0; i < count; i++) {
    const g = Math.floor(i / 5);
    const [x1, y1, x2, y2] = STICKS[i % 5];
    const dx = g * (SIZE + GAP);
    sticks += `<g class="stick"><line x1="${x1 + dx}" y1="${y1}" x2="${x2 + dx}" y2="${y2}" stroke="#c99a5b" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="${x2 + dx}" cy="${y2}" r="3.3" fill="#b3261e"/></g>`;
  }
  return `<svg class="tally" viewBox="0 0 ${width} ${SIZE}" width="${width}" height="${SIZE}" role="img" aria-label="${count}">${sticks}</svg>`;
}
