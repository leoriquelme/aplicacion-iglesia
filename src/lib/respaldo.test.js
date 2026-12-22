import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLECCIONES, FUERA_DEL_RESPALDO, aTexto, armarRespaldo, compararRespaldo, deTexto, enLotes, leerRespaldo } from './respaldo.js';

const iglesia = { id: 'gracia', name: 'GRACIA' };
const leer = (datos) => leerRespaldo(JSON.stringify(armarRespaldo({ iglesia, datos })), iglesia);
const comparar = (datos, actual) => compararRespaldo(leer(datos), { members: {}, ...actual }, { myUid: 'yo' });

describe('respaldo de la iglesia', () => {
  it('cubre todas las colecciones de las reglas (o dice por qué no)', () => {
    const reglas = readFileSync('firestore.rules', 'utf8');
    const iglesiaReglas = reglas.slice(reglas.indexOf('match /churches/{c} {'));
    const enReglas = [...iglesiaReglas.matchAll(/match \/(\w+)\/\{/g)].map((m) => m[1]).filter((x) => x !== 'churches');
    const conocidas = [...COLECCIONES.map((c) => c.id), ...Object.keys(FUERA_DEL_RESPALDO)];
    expect(enReglas.length).toBeGreaterThan(20);
    expect([...new Set(enReglas)].sort()).toEqual([...conocidas].sort());
  });
  it('rechaza archivos dañados, de otra iglesia o de una versión más nueva', () => {
    expect(() => leerRespaldo('hola', iglesia)).toThrow('dañado');
    expect(() => leerRespaldo('{"a":1}', iglesia)).toThrow('no es un respaldo');
    expect(() => leerRespaldo(JSON.stringify(armarRespaldo({ iglesia: { id: 'otra', name: 'OTRA' }, datos: {} })), iglesia)).toThrow('otra iglesia (OTRA)');
    expect(() => leerRespaldo(JSON.stringify({ version: 99, datos: {}, iglesia }), iglesia)).toThrow('más nueva');
  });
  it('acepta los respaldos antiguos de canciones y eventos', () => {
    const r = leerRespaldo(JSON.stringify({ version: 1, church: 'GRACIA', songs: [{ id: 's1', title: 'A' }], events: [{ id: 'e1', name: 'B' }] }), iglesia);
    expect(r.datos).toEqual({ songs: { s1: { title: 'A' } }, events: { e1: { name: 'B' } } });
  });
  it('separa lo que falta de lo que cambió y no toca lo igual', () => {
    const { resumen, cambios } = comparar(
      { songs: { a: { title: 'A', x: 1 }, b: { title: 'B' }, c: { title: 'C' } } },
      { songs: { a: { x: 1, title: 'A' }, b: { title: 'B2' }, nueva: { title: 'N' } } },
    );
    expect(resumen[0]).toMatchObject({ id: 'songs', faltan: 1, distintos: 1 });
    expect(cambios.map((c) => [c.id, c.falta])).toEqual([['b', false], ['c', true]]);
  });
  it('la cuenta y el rol son los de hoy, nunca los del archivo', () => {
    const { cambios } = comparar(
      { people: { ex: { name: 'Ex', uid: 'ex', role: 'admin' }, sigue: { name: 'Sigue', uid: 'sigue', role: 'admin' }, esta: { name: 'Antes', uid: 'esta', role: 'admin', lastSeen: 1 } } },
      { people: { esta: { name: 'Hoy', uid: 'esta', role: 'colaborador', lastSeen: 9 } }, members: { sigue: { role: 'director' } } },
    );
    const por = Object.fromEntries(cambios.map((c) => [c.id, c]));
    expect(por.ex.data).toEqual({ name: 'Ex', uid: '', role: 'colaborador' });
    expect(por.ex.despues).toBeUndefined();
    expect(por.sigue.despues).toEqual({ uid: 'sigue', role: 'director' });
    expect(por.esta.data).toEqual({ name: 'Antes', uid: 'esta', role: 'colaborador', lastSeen: 9 });
  });
  it('fichas antiguas: el estado y el tipo pasan a su lugar', () => {
    const { datos } = leer({ people: { p: { name: 'P', estado: 'inactivo', tipo: 'Visita' } } });
    expect(datos.people.p).toEqual({ name: 'P' });
    expect(datos.estadoPersonas.p).toEqual({ estado: 'inactivo' });
    expect(datos.clasificacionPersonas.p).toEqual({ tipo: 'Visita' });
  });
  it('dice cuando la cuenta no puede cargar algo', () => {
    expect(comparar({ notas: { p: { notas: 'x' } } }, {}).resumen[0]).toMatchObject({ id: 'notas', sinPermiso: true });
  });
  it('las fechas de Firebase van y vuelven', () => {
    const f = { toMillis: () => 5 };
    expect(aTexto({ a: [f] })).toEqual({ a: [{ __fecha: 5 }] });
    expect(deTexto({ a: [{ __fecha: 5 }] }, (ms) => `f${ms}`)).toEqual({ a: ['f5'] });
  });
  it('los envíos respetan la cantidad y el peso', () => {
    const c = (n, largo) => Array.from({ length: n }, () => ({ col: 'people', data: 'x'.repeat(largo) }));
    expect(enLotes(c(900, 1)).map((l) => l.length)).toEqual([400, 400, 100]);
    expect(enLotes(c(100, 60000)).every((l) => l.length <= 67)).toBe(true);
  });
});
