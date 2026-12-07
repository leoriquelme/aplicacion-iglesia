import { describe, expect, it } from 'vitest';
import { detectarFrecuencia, nombreNota, notaDeFrecuencia } from './afinador.js';

const onda = (hz, sr = 44100, n = 4096, armonicos = false) => {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    b[i] = 0.5 * Math.sin(2 * Math.PI * hz * t) + (armonicos ? 0.3 * Math.sin(4 * Math.PI * hz * t) + 0.2 * Math.sin(6 * Math.PI * hz * t) : 0);
  }
  return b;
};

describe('afinador', () => {
  it('nombra la nota y los cents', () => {
    expect(notaDeFrecuencia(440)).toMatchObject({ nota: 'A', octava: 4, cents: 0 });
    expect(notaDeFrecuencia(82.41)).toMatchObject({ nota: 'E', octava: 2, cents: 0 });
    expect(notaDeFrecuencia(445).cents).toBe(20);
    expect(notaDeFrecuencia(0)).toBeNull();
  });
  it('usa la notación latina', () => {
    expect(nombreNota('A', 'latino')).toBe('La');
    expect(nombreNota('F#', 'latino')).toBe('Fa#');
    expect(nombreNota('F#')).toBe('F#');
  });
  it('detecta las cuerdas de la guitarra', () => {
    for (const hz of [82.41, 110, 146.83, 196, 246.94, 329.63]) {
      const f = detectarFrecuencia(onda(hz, 44100, 4096, true), 44100);
      expect(Math.abs(notaDeFrecuencia(f).cents)).toBeLessThan(5);
      expect(notaDeFrecuencia(f).midi).toBe(notaDeFrecuencia(hz).midi);
    }
  });
  it('no inventa notas en silencio', () => {
    expect(detectarFrecuencia(new Float32Array(4096), 44100)).toBeNull();
  });
});
