// Simulated faces, shaped exactly like MediaPipe Face Landmarker results.
// Used by the tests (so the whole pipeline runs without a camera) and by the
// demo mode (so anyone can try the app without turning their webcam on).
// The numbers are hand-made approximations of what real señas produce.

import { NEUTRAL } from './senas.js';

const BASE = {
  browDownLeft: 0.06, browDownRight: 0.06,
  eyeSquintLeft: 0.1, eyeSquintRight: 0.1,
  eyeBlinkLeft: 0.04, eyeBlinkRight: 0.04,
  mouthClose: 0.05, mouthRollLower: 0.03, mouthShrugLower: 0.08,
};

export const PROFILES = {
  [NEUTRAL]: {},
  ancho_espada: {
    browInnerUp: 0.75, browOuterUpLeft: 0.65, browOuterUpRight: 0.65,
    eyeWideLeft: 0.3, eyeWideRight: 0.3, browDownLeft: 0, browDownRight: 0,
  },
  ancho_basto: { eyeBlinkLeft: 0.92, eyeSquintLeft: 0.55, cheekSquintLeft: 0.35, mouthSmileLeft: 0.25, browDownLeft: 0.3 },
  siete_espada: { mouthRight: 0.65, mouthSmileRight: 0.15, mouthDimpleRight: 0.2, jawRight: 0.08 },
  siete_oro: { mouthLeft: 0.65, mouthSmileLeft: 0.15, mouthDimpleLeft: 0.2, jawLeft: 0.08 },
  tres: {
    mouthRollLower: 0.7, mouthUpperUpLeft: 0.25, mouthUpperUpRight: 0.25,
    mouthPressLeft: 0.2, mouthPressRight: 0.2, mouthShrugUpper: 0.15,
  },
  dos: { mouthPucker: 0.85, mouthFunnel: 0.35, cheekPuff: 0.08 },
  ancho_falso: { jawOpen: 0.32, mouthLowerDownLeft: 0.18, mouthLowerDownRight: 0.18, mouthClose: 0 },
  nada: { eyeBlinkLeft: 0.93, eyeBlinkRight: 0.93, eyeSquintLeft: 0.3, eyeSquintRight: 0.3 },
  envido: { headRoll: 0.32 },
};

const ALL_BLENDSHAPES = [
  '_neutral', 'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'eyeBlinkLeft', 'eyeBlinkRight',
  'eyeLookDownLeft', 'eyeLookDownRight', 'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft',
  'eyeLookOutRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeSquintLeft', 'eyeSquintRight',
  'eyeWideLeft', 'eyeWideRight', 'jawForward', 'jawLeft', 'jawOpen', 'jawRight', 'mouthClose',
  'mouthDimpleLeft', 'mouthDimpleRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthFunnel',
  'mouthLeft', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthPressLeft', 'mouthPressRight',
  'mouthPucker', 'mouthRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower',
  'mouthShrugUpper', 'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight', 'noseSneerLeft', 'noseSneerRight',
];

/** Small seeded random generator, so tests are repeatable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Column-major 4x4 transform with rotation R = Rz(roll) * Ry(yaw) * Rx(pitch),
 * the same convention headAngles() reads back.
 */
export function matrixFromAngles({ pitch = 0, yaw = 0, roll = 0 }) {
  const [ca, sa] = [Math.cos(pitch), Math.sin(pitch)];
  const [cb, sb] = [Math.cos(yaw), Math.sin(yaw)];
  const [cg, sg] = [Math.cos(roll), Math.sin(roll)];
  const R = [
    [cg * cb, cg * sb * sa - sg * ca, cg * sb * ca + sg * sa],
    [sg * cb, sg * sb * sa + cg * ca, sg * sb * ca - cg * sa],
    [-sb, cb * sa, cb * ca],
  ];
  const data = new Array(16).fill(0);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) data[col * 4 + row] = R[row][col];
  data[14] = -40; // face roughly 40 cm in front of the camera
  data[15] = 1;
  return data;
}

/**
 * @param {string} senaId
 * @param {{rng?: () => number, noise?: number, intensity?: number, mix?: number}} opts
 *   intensity scales how strongly the seña is made (people differ);
 *   mix in 0..1 blends from neutral to the full seña (for animation);
 *   posture {pitch, roll, yaw} adds a head-pose offset (leaning, slouching);
 *   offset is a per-blendshape shift held for a whole recording, which makes
 *   frames correlated the way real webcam frames are.
 */
export function syntheticResult(
  senaId,
  { rng = Math.random, noise = 0.04, intensity = 1, mix = 1, posture = {}, offset = null } = {},
) {
  const profile = PROFILES[senaId] ?? {};
  const k = intensity * mix;
  const categories = ALL_BLENDSHAPES.map((categoryName, index) => {
    const base = BASE[categoryName] ?? 0.01;
    const target = profile[categoryName];
    let score = target === undefined ? base : base + (target - base) * k;
    score += gaussian(rng) * noise + (offset ? offset[index] : 0);
    return { index, categoryName, score: Math.min(1, Math.max(0, score)), displayName: '' };
  });
  const roll = (profile.headRoll ?? 0) * k + (posture.roll ?? 0) + gaussian(rng) * noise * 0.6;
  const pitch = (profile.headPitch ?? 0) * k + (posture.pitch ?? 0) + gaussian(rng) * noise * 0.6;
  const yaw = (posture.yaw ?? 0) + gaussian(rng) * noise;
  return {
    faceLandmarks: [[]],
    faceBlendshapes: [{ categories, headIndex: 0, headName: '' }],
    facialTransformationMatrixes: [{ rows: 4, columns: 4, data: matrixFromAngles({ pitch, yaw, roll }) }],
  };
}

/** A small random face shift, held fixed for one recording (see offset above). */
export function recordingOffset(rng, size = 0.015) {
  return ALL_BLENDSHAPES.map(() => gaussian(rng) * size);
}
