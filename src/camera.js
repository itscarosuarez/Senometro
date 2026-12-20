// Real source: webcam + MediaPipe Face Landmarker, loaded from the jsDelivr CDN.

const VERSION = '0.10.20';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL_URLS = [
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  // Fallback if you self-host the model: download it into /models (see README).
  'models/face_landmarker.task',
];

async function createLandmarker(vision, fileset) {
  let lastError;
  for (const modelAssetPath of MODEL_URLS) {
    for (const delegate of ['GPU', 'CPU']) {
      try {
        return await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        });
      } catch (err) {
        lastError = err;
      }
    }
  }
  throw lastError;
}

/**
 * @param {HTMLVideoElement} video
 * @param {(step: 'model'|'camera') => void} onStep
 */
export async function createCameraSource(video, onStep = () => {}) {
  onStep('model');
  let landmarker;
  try {
    const vision = await import(`${CDN}/vision_bundle.mjs`);
    const fileset = await vision.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    landmarker = await createLandmarker(vision, fileset);
  } catch (err) {
    throw Object.assign(new Error('model'), { cause: err, kind: 'model' });
  }

  onStep('camera');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
  } catch (err) {
    landmarker.close?.();
    throw Object.assign(new Error('camera'), { cause: err, kind: 'camera' });
  }
  video.srcObject = stream;
  await video.play();

  let lastVideoTime = -1;
  return {
    kind: 'camera',
    /** Returns a result for a new video frame, or undefined if there is none yet. */
    detect(now) {
      if (video.readyState < 2 || video.currentTime === lastVideoTime) return undefined;
      lastVideoTime = video.currentTime;
      return landmarker.detectForVideo(video, now);
    },
    hold() {},
    release() {},
    stop() {
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
      landmarker.close?.();
    },
  };
}
