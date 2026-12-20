// A small k-nearest-neighbours classifier trained on *your* face.
//
// Why calibration instead of hand-tuned thresholds:
//  - faces differ: one person's "raised eyebrows" is another's resting face;
//  - left/right is ambiguous (mirror view, MediaPipe naming, people wink with
//    either eye), and recording your own señas makes that problem disappear;
//  - it's honest machine learning you can explain in two minutes.
//
// Each feature is z-scored with the spread seen during calibration. A floor on
// the standard deviation (one number, or one per feature) keeps features that
// barely moved during calibration from turning small drift into huge distances.

const DEFAULTS = {
  k: 7,
  minStd: 0.05,
  // A frame is "unknown" only when it is further from every calibration
  // sample than the señas are from each other (or than rejectFactor x the
  // spread inside a seña, whichever is larger).
  rejectFactor: 3,
};

export class SenaClassifier {
  constructor(options = {}) {
    this.options = { ...DEFAULTS, ...options };
    this.samples = []; // { label, x: number[] }
    this.model = null;
  }

  addSample(label, x) {
    if (!Array.isArray(x) || x.length === 0) throw new Error('sample must be a non-empty array');
    if (this.samples.length && x.length !== this.samples[0].x.length) {
      throw new Error(`expected ${this.samples[0].x.length} features, got ${x.length}`);
    }
    this.samples.push({ label, x: x.slice() });
    this.model = null;
  }

  removeLabel(label) {
    this.samples = this.samples.filter((s) => s.label !== label);
    this.model = null;
  }

  counts() {
    const out = {};
    for (const s of this.samples) out[s.label] = (out[s.label] ?? 0) + 1;
    return out;
  }

  get labels() {
    return Object.keys(this.counts());
  }

  /** Needs at least two labels to tell anything apart. */
  get ready() {
    return this.labels.length >= 2;
  }

  fit() {
    if (!this.ready) throw new Error('need samples from at least two señas');
    const d = this.samples[0].x.length;
    const n = this.samples.length;

    const mean = new Array(d).fill(0);
    for (const s of this.samples) for (let j = 0; j < d; j++) mean[j] += s.x[j] / n;

    const std = new Array(d).fill(0);
    for (const s of this.samples) for (let j = 0; j < d; j++) std[j] += (s.x[j] - mean[j]) ** 2 / n;
    const { minStd } = this.options;
    for (let j = 0; j < d; j++) {
      const floor = Array.isArray(minStd) ? minStd[j] ?? 0.05 : minStd;
      std[j] = Math.max(Math.sqrt(std[j]), floor);
    }

    const z = this.samples.map((s) => ({ label: s.label, z: standardize(s.x, mean, std) }));

    // When is a frame "like nothing we were taught"? An earlier version used
    // the distance between neighbouring calibration frames, but webcam frames
    // 33 ms apart are almost identical, so that made the threshold tiny and
    // any change in posture read as unknown. Two sturdier yardsticks:
    //  - spread: how far samples sit from their own seña's centre;
    //  - separation: how far the señas' centres are from each other.
    const centroids = new Map();
    for (const label of this.labels) {
      const rows = z.filter((r) => r.label === label);
      const c = new Array(d).fill(0);
      for (const r of rows) for (let j = 0; j < d; j++) c[j] += r.z[j] / rows.length;
      centroids.set(label, c);
    }
    const spread = percentile(z.map((r) => distance(r.z, centroids.get(r.label))), 0.9);
    const cs = [...centroids.values()];
    const gaps = [];
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) gaps.push(distance(cs[i], cs[j]));
    const separation = percentile(gaps, 0.5);
    const rejectDistance = Math.max(spread * this.options.rejectFactor, separation);

    this.model = { mean, std, z, rejectDistance };
    return this;
  }

  /**
   * @returns {{label: string|null, confidence: number, distance: number, votes: object}}
   *   label is null when the frame is too far from everything calibrated.
   */
  predict(x) {
    if (!this.model) this.fit();
    const { mean, std, z, rejectDistance } = this.model;
    const q = standardize(x, mean, std);

    const k = Math.min(this.options.k, z.length);
    const nearest = []; // kept sorted by distance, at most k long
    for (const s of z) {
      const dist = distance(q, s.z);
      if (nearest.length < k || dist < nearest[nearest.length - 1].dist) {
        nearest.push({ label: s.label, dist });
        nearest.sort((a, b) => a.dist - b.dist);
        if (nearest.length > k) nearest.pop();
      }
    }

    const votes = {};
    let total = 0;
    for (const { label, dist } of nearest) {
      const w = 1 / (dist + 1e-6);
      votes[label] = (votes[label] ?? 0) + w;
      total += w;
    }
    let label = null;
    let best = -1;
    for (const [l, w] of Object.entries(votes)) {
      if (w > best) {
        best = w;
        label = l;
      }
    }
    const closest = nearest[0].dist;
    if (closest > rejectDistance) {
      return { label: null, confidence: 0, distance: closest, votes };
    }
    return { label, confidence: best / total, distance: closest, votes };
  }

  /**
   * How far each feature of x is from a label's average, in calibration
   * standard deviations. Used to show "what the machine sees".
   */
  deviationFrom(label, x) {
    if (!this.model) this.fit();
    const rows = this.samples.filter((s) => s.label === label);
    if (!rows.length) return null;
    const d = x.length;
    const centroid = new Array(d).fill(0);
    for (const s of rows) for (let j = 0; j < d; j++) centroid[j] += s.x[j] / rows.length;
    return x.map((v, j) => (v - centroid[j]) / this.model.std[j]);
  }

  // Version 2: 44 features (head pitch dropped). Version 1 files have 45 and
  // can't be mixed with today's frames, so they are rejected.
  toJSON() {
    return { version: 2, options: this.options, samples: this.samples };
  }

  static fromJSON(data) {
    if (!data || data.version !== 2 || !Array.isArray(data.samples)) {
      throw new Error('not a Señómetro calibration file');
    }
    const c = new SenaClassifier(data.options);
    for (const s of data.samples) c.addSample(s.label, s.x);
    return c;
  }
}

function standardize(x, mean, std) {
  const out = new Array(x.length);
  for (let j = 0; j < x.length; j++) out[j] = (x[j] - mean[j]) / std[j];
  return out;
}

function distance(a, b) {
  let s = 0;
  for (let j = 0; j < a.length; j++) s += (a[j] - b[j]) ** 2;
  return Math.sqrt(s);
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const i = Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)));
  return sorted[i];
}
