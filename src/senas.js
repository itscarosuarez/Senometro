// The catalogue of truco signals (señas) the app knows about.
// Sources: Buenos Aires tourism board's truco guide and common usage.
// Order follows card strength, strongest first.

export const NEUTRAL = 'neutral';

export const SENAS = [
  {
    id: NEUTRAL,
    act: { es: 'Cara normal', en: 'Neutral' },
    card: null,
    name: { es: 'Cara normal', en: 'Neutral face' },
    how: { es: 'Mirá a la cámara, relajada', en: 'Look at the camera, relaxed' },
  },
  {
    id: 'ancho_espada',
    act: { es: 'Cejas arriba', en: 'Brows up' },
    card: { n: 1, suit: 'espada' },
    brava: true,
    name: { es: 'Ancho de espada', en: 'Ace of swords' },
    how: { es: 'Levantá las cejas', en: 'Raise your eyebrows' },
  },
  {
    id: 'ancho_basto',
    act: { es: 'Guiño', en: 'Wink' },
    card: { n: 1, suit: 'basto' },
    brava: true,
    name: { es: 'Ancho de basto', en: 'Ace of clubs' },
    how: { es: 'Guiñá un ojo', en: 'Wink' },
  },
  {
    id: 'siete_espada',
    act: { es: 'Boca a la derecha', en: 'Mouth right' },
    card: { n: 7, suit: 'espada' },
    brava: true,
    name: { es: 'Siete de espada', en: 'Seven of swords' },
    how: { es: 'Corré la boca hacia tu derecha', en: 'Pull your mouth to your right' },
  },
  {
    id: 'siete_oro',
    act: { es: 'Boca a la izquierda', en: 'Mouth left' },
    card: { n: 7, suit: 'oro' },
    brava: true,
    name: { es: 'Siete de oro', en: 'Seven of coins' },
    how: { es: 'Corré la boca hacia tu izquierda', en: 'Pull your mouth to your left' },
  },
  {
    id: 'tres',
    act: { es: 'Morder el labio', en: 'Bite lip' },
    card: { n: 3, suit: 'any' },
    name: { es: 'Un tres', en: 'A three' },
    how: { es: 'Mordete el labio de abajo', en: 'Bite your lower lip' },
  },
  {
    id: 'dos',
    act: { es: 'Beso', en: 'Kiss' },
    card: { n: 2, suit: 'any' },
    name: { es: 'Un dos', en: 'A two' },
    how: { es: 'Tirá un beso', en: 'Blow a kiss' },
  },
  {
    id: 'ancho_falso',
    act: { es: 'Boca entreabierta', en: 'Mouth ajar' },
    card: { n: 1, suit: 'copa' },
    extra: true,
    name: { es: 'Ancho falso', en: 'False ace' },
    how: { es: 'Abrí apenas la boca', en: 'Open your mouth slightly' },
  },
  {
    id: 'nada',
    act: { es: 'Ojos cerrados', en: 'Eyes shut' },
    card: null,
    back: true,
    extra: true,
    name: { es: 'Nada, no veo', en: 'Nothing good' },
    how: { es: 'Cerrá los dos ojos', en: 'Close both eyes' },
  },
  {
    id: 'envido',
    act: { es: 'Cabeza de costado', en: 'Head tilt' },
    card: null,
    extra: true,
    name: { es: 'Tengo envido', en: 'I have envido' },
    how: { es: 'Incliná la cabeza hacia un costado', en: 'Tilt your head to one side' },
  },
];

const byId = new Map(SENAS.map((s) => [s.id, s]));

export function getSena(id) {
  return byId.get(id) ?? null;
}

/** Señas that stand for a card in your hand (not "nothing" or "envido"). */
export function isCardSena(id) {
  const s = byId.get(id);
  return Boolean(s && s.card);
}
