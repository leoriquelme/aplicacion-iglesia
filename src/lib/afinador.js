// Afinador: escucha el micrófono, encuentra la frecuencia y dice qué nota es y cuán desafinada está.
// Todo ocurre en el teléfono; nada se guarda ni se envía.

const NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LATINAS = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

/** Cuerdas al aire de la guitarra (de grave a aguda), para mostrarlas como guía. */
export const CUERDAS_GUITARRA = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

/** Nombre de una nota en la notación elegida ('americano' o 'latino'). */
export function nombreNota(nota, notacion = 'americano') {
  if (notacion !== 'latino') return nota;
  return LATINAS[nota[0]] + nota.slice(1);
}

/** De una frecuencia (Hz) a la nota más cercana: { nota, octava, cents }. cents va de -50 a +50. */
export function notaDeFrecuencia(hz, la = 440) {
  if (!(hz > 0)) return null;
  const midi = 69 + 12 * Math.log2(hz / la);
  const cercano = Math.round(midi);
  const cents = Math.round((midi - cercano) * 100);
  return { nota: NOTAS[((cercano % 12) + 12) % 12], octava: Math.floor(cercano / 12) - 1, cents, midi: cercano };
}

/**
 * Encuentra la frecuencia fundamental de un trozo de audio (autocorrelación).
 * Devuelve null si hay silencio o el sonido no es claro.
 */
export function detectarFrecuencia(buf, sampleRate) {
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / n);
  if (rms < 0.01) return null; // silencio

  // Busca entre 60 Hz y 1200 Hz (de un bajo a la cuerda aguda de guitarra y la voz).
  const minLag = Math.floor(sampleRate / 1200);
  const maxLag = Math.min(Math.floor(sampleRate / 60), n - 1);
  const corr = new Float32Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i < n - lag; i++) s += buf[i] * buf[i + lag];
    corr[lag] = s / (n - lag);
  }
  let energia = 0;
  for (let i = 0; i < n; i++) energia += buf[i] * buf[i];
  energia /= n;

  // El primer pico fuerte (para no confundir con la octava de abajo).
  let max = 0;
  for (let lag = minLag; lag <= maxLag; lag++) if (corr[lag] > max) max = corr[lag];
  if (max < energia * 0.5) return null; // ruido, no una nota
  let mejor = -1;
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (corr[lag] >= max * 0.9 && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) { mejor = lag; break; }
  }
  if (mejor < 0) return null;

  // Afina el pico entre muestras (interpolación parabólica).
  const a = corr[mejor - 1], b = corr[mejor], c = corr[mejor + 1];
  const d = a - 2 * b + c;
  const ajuste = d ? (a - c) / (2 * d) : 0;
  return sampleRate / (mejor + ajuste);
}
