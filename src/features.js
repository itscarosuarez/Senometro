// Turns one MediaPipe Face Landmarker result into a plain feature vector.
//
// MediaPipe gives 52 "blendshapes" (ARKit-style facial muscle scores, 0..1)
// plus a 4x4 head transform matrix. We keep the blendshapes that describe
// expressions and drop the eight gaze ones (eyeLook*): where you happen to be
// looking is not a seña, and including it adds noise. We add head roll so
// that "tilt your head" (envido) can be learned too. Head pitch is left out:
// it mostly measures how you're sitting (leaning in, looking down at cards).

export const BLENDSHAPES = [
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight',
  'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawOpen', 'jawRight',
  'mouthClose', 'mouthDimpleLeft', 'mouthDimpleRight', 'mouthFrownLeft', 'mouthFrownRight',
  'mouthFunnel', 'mouthLeft', 'mouthLowerDownLeft', 'mouthLowerDownRight',
  'mouthPressLeft', 'mouthPressRight', 'mouthPucker', 'mouthRight',
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight', 'noseSneerLeft', 'noseSneerRight',
];

export const HEAD_FEATURES = ['headRoll'];

export const FEATURE_NAMES = [...BLENDSHAPES, ...HEAD_FEATURES];

const blendIndex = new Map(BLENDSHAPES.map((name, i) => [name, i]));

/**
 * Head angles (radians) from a 4x4 transform matrix stored column-major,
 * the way MediaPipe returns it in facialTransformationMatrixes[i].data.
 */
export function headAngles(data) {
  // r(row, col) reads the rotation part of a column-major 4x4 matrix.
  const r = (row, col) => data[col * 4 + row];
  const pitch = Math.atan2(r(2, 1), r(2, 2));
  const yaw = Math.asin(Math.max(-1, Math.min(1, -r(2, 0))));
  const roll = Math.atan2(r(1, 0), r(0, 0));
  return { pitch, yaw, roll };
}

/**
 * @param {object} result  FaceLandmarkerResult (or a look-alike)
 * @returns {number[] | null}  feature vector, or null when no face is found
 */
export function toFeatures(result) {
  const shapes = result?.faceBlendshapes?.[0]?.categories;
  if (!shapes || shapes.length === 0) return null;

  const v = new Array(FEATURE_NAMES.length).fill(0);
  for (const c of shapes) {
    const i = blendIndex.get(c.categoryName);
    if (i !== undefined) v[i] = c.score;
  }

  const m = result.facialTransformationMatrixes?.[0]?.data;
  if (m && m.length === 16) {
    v[BLENDSHAPES.length] = headAngles(m).roll;
  }
  return v;
}

// Smallest standard deviation each feature is allowed when z-scoring.
// Real faces drift a little over minutes (light, distance, tiredness), more
// than they do during a 1.5-second recording; the floors absorb that drift.
// About 0.05 for blendshapes, and 0.12 rad (~7 degrees) for head roll, since
// people tilt their heads naturally and only a deliberate tilt means envido.
export const FEATURE_MIN_STD = FEATURE_NAMES.map((name) => (name === 'headRoll' ? 0.12 : 0.05));
