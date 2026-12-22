import { describe, expect, it } from 'vitest';
import { vidrios } from './vitral.js';

describe('vitral de la portada', () => {
  it('son pedazos distintos, sin números rotos y con tonos de 0 a 4', () => {
    const v = vidrios();
    expect(new Set(v.map((x) => x.d)).size).toBe(v.length);
    expect(v.every((x) => !/NaN|undefined/.test(x.d) && x.tono >= 0 && x.tono <= 4)).toBe(true);
  });
});
