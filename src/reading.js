// "Read señas" mode: collects the señas seen during one hand and says what
// your partner is holding.

import { getSena, isCardSena } from './senas.js';

const BRAVA_ORDER = ['ancho_espada', 'ancho_basto', 'siete_espada', 'siete_oro'];

/**
 * @param {string[]} events  seña ids in the order they were seen
 * @returns {{cards: string[], envido: boolean, nada: boolean, verdict: {es: string, en: string}}}
 */
export function readHand(events) {
  const cards = events.filter(isCardSena).slice(-3); // a truco hand has 3 cards
  const envido = events.includes('envido');
  const nada = events.includes('nada') && cards.length === 0;
  return { cards, envido, nada, verdict: verdict(cards, nada) };
}

function verdict(cards, nada) {
  if (nada) return { es: 'Mano para el olvido. Al mazo.', en: 'Terrible hand. Fold.' };
  if (!cards.length) return { es: 'Esperando señas…', en: 'Waiting for señas…' };

  const bravas = cards.filter((c) => BRAVA_ORDER.includes(c));
  const best = [...cards].sort((a, b) => rank(a) - rank(b))[0];
  const bestName = getSena(best).name;

  if (best === 'ancho_espada' && bravas.length >= 2) {
    return { es: '¡Quiero retruco! Tiene la mano del año.', en: 'Raise it! Hand of the year.' };
  }
  if (best === 'ancho_espada') {
    return { es: 'Tiene la que mata a todas. Cantá truco.', en: 'Holding the top card. Call truco.' };
  }
  if (bravas.length) {
    return {
      es: `Viene con ${bestName.es.toLowerCase()}. Se puede jugar.`,
      en: `Best card: ${bestName.en.toLowerCase()}. Playable.`,
    };
  }
  return { es: 'Cartas del montón. Jugá con cuidado.', en: 'Middling cards. Play it safe.' };
}

function rank(id) {
  const order = ['ancho_espada', 'ancho_basto', 'siete_espada', 'siete_oro', 'tres', 'dos', 'ancho_falso'];
  const i = order.indexOf(id);
  return i === -1 ? 99 : i;
}
