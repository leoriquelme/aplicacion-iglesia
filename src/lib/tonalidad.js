import { displayKey, parseChord } from './chordpro.js';

// Para elegir el tono tocando una tecla de piano.
const BLANCAS = [0, 2, 4, 5, 7, 9, 11];
const NEGRAS = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]]; // [nota, a la derecha de cuántas blancas]

/** Lleva cualquier cantidad de medios tonos al camino más corto: entre -5 y +6. */
export function pasosCortos(steps) {
  const d = ((steps % 12) + 12) % 12;
  return d > 6 ? d - 12 : d;
}

/** Nombre del tono con ♭ y ♯ de verdad (ej. "Bbm" → "B♭m", "Sib" → "Si♭"). */
export function nombreTono(tono, steps, notation) {
  return displayKey(tono, steps, notation).replace('#', '♯').replace(/^(Do|Re|Mi|Fa|Sol|La|Si|[A-G])b/, '$1♭');
}

/** Las 12 teclas, de Do a Si: nombre, medios tonos desde el original y, en las negras, su lugar. */
export function teclasDePiano(tono, notation) {
  const p = parseChord(tono || '');
  if (!p) return [];
  const tecla = (nota) => {
    const steps = pasosCortos(nota - p.root);
    return { steps, nombre: nombreTono(tono, steps, notation).replace(/m$/, '') };
  };
  return [...BLANCAS.map(tecla), ...NEGRAS.map(([nota, lugar]) => ({ ...tecla(nota), lugar }))];
}
