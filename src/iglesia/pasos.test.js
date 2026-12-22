import { describe, expect, it } from 'vitest';
import { esNueva, pasosDe } from './pasos.js';

const hechos = (x) => pasosDe({ myUid: 'yo', ...x }).filter((p) => p.hecho).map((p) => p.id);
const yo = { key: 'yo', uid: 'yo', role: 'admin' };

describe('primeros pasos', () => {
  it('una iglesia recién creada no tiene ninguno hecho', () => {
    expect(hechos({ church: {}, people: [yo] })).toEqual([]);
  });
  it('se marcan solos', () => {
    expect(hechos({ church: { logo: 'x' }, people: [yo, { key: 'a', name: 'Ana' }], songs: [{ id: 's' }], hayAsistencia: true })).toEqual(['logo', 'personas', 'canciones', 'asistencia']);
    expect(hechos({ church: { servicio: { dia: 0, hora: '11:45', elegido: false } } })).toEqual([]);
    expect(hechos({ church: { servicio: { dia: 6, hora: '19:00', elegido: true } } })).toEqual(['servicio']);
    expect(hechos({ people: [yo, { key: 'b', uid: 'b', role: 'colaborador' }] })).toEqual(['invitar']);
    expect(hechos({ people: [yo, { key: 'b', uid: 'b', role: 'director' }] })).toEqual(['invitar', 'roles']);
    expect(hechos({ people: [yo, { key: 'b', uid: 'b' }], equipo: new Map([['b', { estado: 'aceptado' }]]) })).toEqual(['invitar', 'roles']);
  });
  it('los datos de ejemplo no cuentan', () => {
    expect(hechos({ people: [yo, { key: 'e', ejemplo: true }], songs: [{ id: 'h', ejemplo: true }] })).toEqual([]);
  });
  it('solo las iglesias nuevas', () => {
    expect(esNueva({ createdAt: 1000 }, 2000)).toBe(true);
    expect(esNueva({ createdAt: 1000 }, 1000 + 46 * 864e5)).toBe(false);
    expect(esNueva({})).toBe(false);
  });
});
