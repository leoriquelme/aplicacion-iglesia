// Cómo se acomoda una canción en la hoja impresa.
import { arrangeSections, parseSong } from './chordpro.js';
import { convertPlainChords } from './importar.js';

const LINEAS_UNA_COLUMNA = 20; // más líneas que estas no caben en una hoja A4 a una columna
const LETRAS_POR_COLUMNA = 46; // un verso más largo que esto se cortaría en media hoja

/** true si la canción es larga y sus versos son cortos: a dos columnas suele caber en una sola hoja. */
export function enDosColumnas(content, order) {
  const partes = arrangeSections(parseSong(convertPlainChords(content)), order);
  const lineas = partes.flatMap((p) => p.lines);
  const largo = (l) => (l.type === 'comment' ? l.text : l.segments.map((s) => s.text).join('')).trim().length;
  return lineas.length + partes.length > LINEAS_UNA_COLUMNA && lineas.every((l) => largo(l) <= LETRAS_POR_COLUMNA);
}
