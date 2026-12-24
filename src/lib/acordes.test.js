import { describe, expect, it } from 'vitest';
import { usaAcordes } from './acordes.js';

describe('quién ve acordes de entrada', () => {
  const hermano = { mode: 'cloud', can: { edit: false }, me: { teams: [] } };
  it('un hermano que no sirve en música ve la letra sola', () => {
    expect(usaAcordes(hermano)).toBe(false);
    expect(usaAcordes({ ...hermano, me: { teams: ['Sonido'] } })).toBe(false);
  });
  it('músicos, cantantes, equipos propios, directores y quien usa Adora sin iglesia ven acordes', () => {
    ['Bajo', 'Coro', 'Cuerdas'].forEach((t) => expect(usaAcordes({ ...hermano, me: { teams: [t] } })).toBe(true));
    expect(usaAcordes({ ...hermano, can: { edit: true } })).toBe(true);
    expect(usaAcordes({ ...hermano, mode: 'personal' })).toBe(true);
  });
});
