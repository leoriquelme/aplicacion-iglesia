import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SUBCOLECCIONES } from './colecciones.js';

it('al eliminar una iglesia se borra todo lo que las reglas permiten guardar en ella', () => {
  const reglas = readFileSync('firestore.rules', 'utf8');
  const adentro = reglas.split('match /churches/{c} {')[1];
  const colecciones = [...adentro.matchAll(/match \/(\w+)\/\{/g)].map((m) => m[1]);
  expect(colecciones.length).toBeGreaterThan(20);
  expect(colecciones.filter((c) => !SUBCOLECCIONES.includes(c))).toEqual([]);
});
