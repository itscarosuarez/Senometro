// Turns a noisy stream of per-frame predictions into clean "seña events".
//
// A seña is a deliberate expression held for a moment. Two things get in the way:
//  - single frames flicker between classes, so we take a majority vote over
//    the last few frames;
//  - normal blinks look like "close both eyes" for ~100-150 ms, so a seña has
//    to be held for minHoldMs before it counts.
// After an event fires, the same expression won't fire again until the face
// goes back to neutral (or switches to a different seña).
// Envido ("tilt your head") needs a longer hold: people tilt their heads all
// the time while playing, and only a deliberate tilt should count.

import { NEUTRAL } from './senas.js';

const DEFAULTS = {
  windowSize: 7,
  minHoldMs: 300,
  holdMs: { envido: 650 }, // per-seña overrides of minHoldMs
  minConfidence: 0.55,
};

export class SenaDetector {
  constructor(options = {}) {
    this.options = { ...DEFAULTS, ...options };
    this.reset();
  }

  reset() {
    this.recent = [];
    this.current = NEUTRAL;
    this.since = 0;
    this.lastTime = 0;
    this.fired = false;
  }

  holdFor(label) {
    return this.options.holdMs?.[label] ?? this.options.minHoldMs;
  }

  /** The current seña only once it has been held long enough (for display). */
  get stable() {
    return this.lastTime - this.since >= this.holdFor(this.current) ? this.current : NEUTRAL;
  }

  /**
   * @param {{label: string|null, confidence: number} | null} prediction  null = no face
   * @param {number} timeMs
   * @returns {{label: string, at: number, heldMs: number} | null}
   */
  push(prediction, timeMs) {
    const { windowSize, minConfidence } = this.options;
    const label =
      prediction && prediction.label && prediction.confidence >= minConfidence
        ? prediction.label
        : NEUTRAL;

    this.lastTime = timeMs;
    this.recent.push(label);
    if (this.recent.length > windowSize) this.recent.shift();

    const smoothed = majority(this.recent);
    if (smoothed !== this.current) {
      this.current = smoothed;
      this.since = timeMs;
      this.fired = false;
    }

    if (this.current !== NEUTRAL && !this.fired && timeMs - this.since >= this.holdFor(this.current)) {
      this.fired = true;
      return { label: this.current, at: timeMs, heldMs: timeMs - this.since };
    }
    return null;
  }
}

function majority(labels) {
  const counts = new Map();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  let best = NEUTRAL;
  let bestCount = 0;
  for (const [l, c] of counts) {
    // Ties go to neutral: when unsure, don't claim a seña.
    if (c > bestCount || (c === bestCount && l === NEUTRAL)) {
      best = l;
      bestCount = c;
    }
  }
  return bestCount > labels.length / 2 ? best : NEUTRAL;
}
