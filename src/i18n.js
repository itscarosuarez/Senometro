// Spanish first (it's truco), English for everyone else.

const STRINGS = {
  tagline: ['Leé las señas del truco con la cámara', 'Reads truco signals from your face'],
  srcCamera: ['Cámara', 'Camera'],
  srcDemo: ['Demo sin cámara', 'Demo, no camera'],
  startTitle: ['¿Jugamos un truco?', 'Fancy a game of truco?'],
  startCamera: ['Encender cámara', 'Turn on camera'],
  startNote: [
    'Todo corre en tu navegador. Tu cara no sale de tu compu.',
    'Everything runs in your browser. Your face never leaves your computer.',
  ],
  loadingModel: ['Cargando el modelo de cara…', 'Loading the face model…'],
  askingCamera: ['Pidiendo permiso para la cámara…', 'Asking for camera access…'],
  camDenied: [
    'No pude usar la cámara. Revisá los permisos o probá el demo.',
    "Couldn't use the camera. Check permissions or try the demo.",
  ],
  modelFailed: ['No pude cargar el modelo de cara. ¿Tenés internet?', "Couldn't load the face model. Are you online?"],
  noFace: ['No veo una cara', 'No face in view'],
  needCalib: ['Calibrá para empezar', 'Calibrate to start'],
  tabCalibrate: ['Calibrar', 'Calibrate'],
  tabPractice: ['Practicar', 'Practice'],
  tabRead: ['Leer señas', 'Read señas'],
  calTitle: ['Enseñale tu cara', 'Teach it your face'],
  calIntro: [
    'Hacé cada seña cuando te lo pida y sostenela un segundo y medio. Empezá por la cara normal.',
    'Make each seña when asked and hold it for a second and a half. Start with your neutral face.',
  ],
  calAll: ['Calibrar todo', 'Calibrate everything'],
  calRecord: ['Grabar', 'Record'],
  calRedo: ['Repetir', 'Redo'],
  calPending: ['Pendiente', 'Not yet'],
  calSamples: ['{n} muestras', '{n} samples'],
  calClear: ['Borrar todo', 'Clear all'],
  calExport: ['Descargar datos', 'Download data'],
  calImport: ['Cargar datos', 'Load data'],
  calCancel: ['Cancelar', 'Cancel'],
  calGet: ['Preparate', 'Get ready'],
  calNow: ['¡Ahora! Sostenela', 'Now! Hold it'],
  calNoFace: ['No vi bien tu cara. Probá con más luz.', "Couldn't see your face well. Try more light."],
  calDone: ['Listo. Ya podés practicar o leer señas.', 'Done. You can practise or read señas now.'],
  calLoaded: ['Datos cargados', 'Data loaded'],
  calBadFile: ['Ese archivo no es una calibración', 'That file is not a calibration'],
  extra: ['extra', 'extra'],
  prTitle: ['Practicá tus señas', 'Practise your señas'],
  prIntro: [
    'Te reparto una carta y vos hacés su seña: {s} segundos por carta. Los aciertos se anotan para nosotros, los errores para ellos.',
    'I deal you a card and you make its seña: {s} seconds per card. Hits go on our side of the score pad, misses on theirs.',
  ],
  prStart: ['Repartir', 'Deal'],
  prHint: ['Mostrar pista', 'Show hint'],
  prRounds: ['Partida a', 'Play to'],
  tallyUs: ['Nosotros', 'Us'],
  tallyThem: ['Ellos', 'Them'],
  prNeed: ['Primero calibrá la cara normal y al menos una seña.', 'First calibrate your neutral face and at least one seña.'],
  prHit: ['¡Bien!', 'Nice!'],
  prMiss: ['Eso fue: {x}', 'That was: {x}'],
  prTimeout: ['Se acabó el tiempo', 'Out of time'],
  prScore: ['{h} de {n}', '{h} of {n}'],
  prAccuracy: ['aciertos', 'correct'],
  prAvg: ['tiempo promedio por seña', 'average time per seña'],
  prConfusion: ['Qué detectó en cada carta', 'What it detected for each card'],
  prAgain: ['Otra vez', 'Play again'],
  prTarget: ['Hacé la seña de', 'Make the seña for'],
  prTimeoutCol: ['sin seña', 'none'],
  prCard: ['carta pedida', 'card asked'],
  rdTitle: ['Leé las señas de tu compañero', "Read your partner's señas"],
  rdIntro: [
    'Apuntá la cámara a quien hace las señas y mirá qué cartas va mostrando en esta mano.',
    'Point the camera at whoever is signalling and watch the cards come in for this hand.',
  ],
  rdNew: ['Nueva mano', 'New hand'],
  rdEnvido: ['Tiene envido', 'Has envido'],
  rdLog: ['Señas vistas', 'Señas seen'],
  rdEmpty: ['Todavía nada', 'Nothing yet'],
  machine: ['Lo que ve la máquina', 'What the machine sees'],
  machineNote: [
    'Los músculos de la cara que más se alejan de tu cara normal, en desvíos estándar.',
    'The face muscles furthest from your neutral face, in standard deviations.',
  ],
  machineRaw: ['Calibrá la cara normal para ver la comparación.', 'Calibrate your neutral face to see the comparison.'],
  demoNote: [
    'Cara simulada: tocá una seña o usá las teclas 1 a 9. El clasificador no sabe que es de mentira.',
    "Simulated face: tap a seña or use keys 1 to 9. The classifier doesn't know it's fake.",
  ],
  demoCal: [
    'En el demo, la cara simulada hace cada seña sola. Tocá «Calibrar todo» y mirá.',
    'In the demo, the simulated face makes each seña by itself. Tap "Calibrate everything" and watch.',
  ],
  calConfirm: ['Tocá de nuevo para borrar', 'Tap again to clear'],
  unknown: ['No se parece a nada calibrado', "Doesn't match anything you calibrated"],
  footer: [
    'Hecho con MediaPipe Face Landmarker. Antecedente: Castillo, Avendaño y Goussies (UBA, 2012).',
    'Built on MediaPipe Face Landmarker. Prior work: Castillo, Avendaño & Goussies (UBA, 2012).',
  ],
};

let lang = 'es';

export function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
}

export function getLang() {
  return lang;
}

export function t(key, vars = {}) {
  const pair = STRINGS[key];
  if (!pair) return key;
  let s = pair[lang === 'es' ? 0 : 1];
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

/** Fill every element that has data-i18n="key". */
export function translatePage(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
}

/** Pick the right language from a {es, en} pair. */
export function pick(pair) {
  return pair?.[lang] ?? pair?.es ?? '';
}
