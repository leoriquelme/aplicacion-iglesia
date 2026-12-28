import { describe, expect, it } from 'vitest';
import { enDosColumnas } from './hojaCancion.js';

const parte = (nombre, lineas, texto = '[C]Una línea corta') => `[${nombre}]\n${Array(lineas).fill(texto).join('\n')}`;

describe('enDosColumnas', () => {
  it('una canción corta va a una columna', () => {
    expect(enDosColumnas(parte('VERSO', 4))).toBe(false);
  });
  it('una canción larga de versos cortos va a dos', () => {
    expect(enDosColumnas([parte('VERSO', 8), parte('CORO', 8), parte('PUENTE', 8)].join('\n\n'))).toBe(true);
  });
  it('si un verso no cabe en media hoja, queda a una', () => {
    expect(enDosColumnas([parte('VERSO', 20), parte('CORO', 1, 'palabra '.repeat(8))].join('\n\n'))).toBe(false);
  });
  it('cuenta las partes que se repiten en el orden elegido', () => {
    const letra = [parte('VERSO', 6), parte('CORO', 6)].join('\n\n');
    expect(enDosColumnas(letra)).toBe(false);
    expect(enDosColumnas(letra, ['VERSO', 'CORO', 'VERSO', 'CORO'])).toBe(true);
  });
});
