// Practice mode: the app shows a card, you make its seña.
// Pure logic so it can be tested without a camera.

export class PracticeSession {
  /**
   * @param {string[]} labels  señas to practise (calibrated ones, minus neutral)
   * @param {{rounds?: number, rng?: () => number}} options
   */
  constructor(labels, { rounds = 10, rng = Math.random } = {}) {
    if (!labels.length) throw new Error('nothing to practise');
    this.labels = [...labels];
    this.rounds = rounds;
    this.rng = rng;
    this.queue = this.#buildQueue();
    this.results = []; // { target, detected, ms }
  }

  // Every seña shows up at least once before any repeats, in random order.
  #buildQueue() {
    const q = [];
    while (q.length < this.rounds) {
      const batch = shuffle([...this.labels], this.rng);
      // avoid the same card twice in a row across batches
      if (q.length && batch.length > 1 && batch[0] === q[q.length - 1]) batch.push(batch.shift());
      q.push(...batch);
    }
    return q.slice(0, this.rounds);
  }

  get done() {
    return this.results.length >= this.rounds;
  }

  get target() {
    return this.done ? null : this.queue[this.results.length];
  }

  /** detected = the seña the detector fired, or null if time ran out. */
  record(detected, ms = null) {
    if (this.done) throw new Error('session is over');
    this.results.push({ target: this.target, detected, ms });
  }

  summary() {
    const perLabel = {};
    const confusion = {};
    for (const l of this.labels) {
      perLabel[l] = { hits: 0, total: 0 };
      confusion[l] = {};
    }
    let hits = 0;
    const times = [];
    for (const r of this.results) {
      const ok = r.detected === r.target;
      perLabel[r.target].total++;
      if (ok) {
        perLabel[r.target].hits++;
        hits++;
        if (r.ms != null) times.push(r.ms);
      }
      const key = r.detected ?? 'timeout';
      confusion[r.target][key] = (confusion[r.target][key] ?? 0) + 1;
    }
    return {
      rounds: this.results.length,
      hits,
      accuracy: this.results.length ? hits / this.results.length : 0,
      avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
      perLabel,
      confusion,
    };
  }
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
