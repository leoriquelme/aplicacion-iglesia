import { describe, expect, it } from 'vitest';
import { calcularGraficos, mesesAntes } from './graficos.js';

const HOY = '2026-12-28';
const domingos = (n) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 27 - 7 * i)).toISOString().slice(0, 10)).reverse();
/** `quienes`: { ana: '1101…' } un carácter por reunión, de la más antigua a la más nueva. */
const armar = (quienes, extra = {}) => {
  const largo = Object.values(quienes)[0].length;
  const events = domingos(largo).map((date, i) => ({ id: `e${i}`, name: 'Servicio de Adoración', tipo: 'culto', date }));
  const asistencia = new Map();
  Object.entries(quienes).forEach(([k, s]) => [...s].forEach((x, i) => { if (x === '1' || x === 'v') asistencia.set(`e${i}__${k}`, { eventId: `e${i}`, personKey: k, date: events[i].date, ...(x === 'v' ? { tipo: 'visita' } : {}) }); }));
  const people = Object.keys(quienes).map((k) => ({ key: k, name: k, tipo: 'Regular', rangoEdad: 'Adulto', ...(extra[k] || {}) }));
  return { events, asistencia, people, hoy: HOY };
};
const keys = (ps) => ps.map((p) => p.key).sort();

describe('gráficos del pastor', () => {
  it('resta meses sin pasarse de fin de mes', () => {
    expect(mesesAntes('2026-12-28', 3)).toBe('2026-09-28');
    expect(mesesAntes('2026-05-31', 3)).toBe('2026-02-28');
    expect(mesesAntes('2026-01-15', 12)).toBe('2025-01-15');
  });
  it('promedio, niños y comparación con el período anterior', () => {
    // 26 reuniones: ana viene siempre; leo (niño) solo en las últimas 13.
    const g = calcularGraficos(armar({ ana: '1'.repeat(26), leo: '0'.repeat(13) + '1'.repeat(13) }, { leo: { rangoEdad: 'Niño' } }));
    expect(g.resumen).toMatchObject({ promedio: 2, anterior: 1, delta: 1, reuniones: 13, distintas: 2 });
    expect(g.columnas).toHaveLength(13);
    expect(g.columnas.at(-1)).toMatchObject({ total: 2, ninos: 1, adultos: 1, label: '27 dic' });
  });
  it('sin reuniones anteriores no inventa una comparación; con muchas agrupa por mes', () => {
    const d = armar({ ana: '1'.repeat(20) });
    expect(calcularGraficos({ ...d, meses: 6 })).toMatchObject({ porMes: true, resumen: { delta: null } });
    expect(calcularGraficos({ ...d, meses: 6 }).columnas.at(-1)).toMatchObject({ label: 'dic', total: 1 });
  });
  it('qué tan seguido vienen: cada persona en un solo grupo', () => {
    const g = calcularGraficos(armar({ a: '11111111', b: '10101010', c: '10001000', d: '10000000', e: '00000000' }));
    expect(g.frecuencia.map((x) => keys(x.ps))).toEqual([['a'], ['b'], ['c'], ['d'], ['e']]);
  });
  it('distingue a quien dejó de venir de quien viene menos; deja fuera a visitas e inactivos', () => {
    const g = calcularGraficos(armar({ fiel: '111111111111', dejo: '111111111000', menos: '111111010001', visita: '111111111000', inactivo: '111111111000' },
      { visita: { tipo: 'Visita' }, inactivo: { estado: 'inactivo' } }));
    expect(g.dejaron.map((x) => [x.p.key, x.faltas])).toEqual([['dejo', 3]]);
    expect(g.menos.map((x) => [x.p.key, x.antes, x.ahora])).toEqual([['menos', 6, 2]]);
  });
  it('con pocas reuniones avisa que falta para saber, en vez de decir que nadie dejó de venir', () => {
    const con = (n) => calcularGraficos(armar({ ana: '1'.repeat(n) }));
    expect(con(4)).toMatchObject({ pocasParaDejaron: true, pocasParaMenos: true });
    expect(con(5)).toMatchObject({ pocasParaDejaron: false, pocasParaMenos: true });
    expect(con(8)).toMatchObject({ pocasParaDejaron: false, pocasParaMenos: false });
  });
  it('muestra todos los equipos, primero los que tienen menos gente', () => {
    const d = armar({ a: '11', b: '11' }, { a: { teams: Array.from({ length: 12 }, (_, i) => `T${i}`) }, b: { teams: ['T0'] } });
    const { equipos } = calcularGraficos(d);
    expect(equipos).toHaveLength(12);
    expect(equipos.at(-1)).toMatchObject({ label: 'T0', v: 2 });
  });
  it('familias: cuenta desde la última vez que vino alguien de la casa', () => {
    const d = armar({ a: '1111', b: '1000', c: '1000', d: '0000' }, { a: { familiaId: 'f1' }, b: { familiaId: 'f1' }, c: { familiaId: 'f2' }, d: { familiaId: 'f3' } });
    const g = calcularGraficos({ ...d, familias: new Map([['f1', { name: 'Uno' }], ['f2', { name: 'Dos' }], ['f3', { name: 'Tres' }]]) });
    expect(g.casas.map((x) => x.casas.map((c) => c.nombre))).toEqual([['Uno'], [], ['Dos'], ['Tres']]);
  });
  it('visitas: llegaron, volvieron y siguen, aunque ya no sean visita o las hayan sacado', () => {
    const d = armar({ x: '11111111', una: '00v00000', vuelve: 'v1000000', queda: '0000v111', nueva: '0000000v' }, { una: { tipo: 'Visita', estado: 'inactivo' }, vuelve: { tipo: 'Visita' }, nueva: { tipo: 'Visita' } });
    d.asistencia.set('e2__una', { ...d.asistencia.get('e2__una'), invitadoPor: 'x' });
    const g = calcularGraficos(d);
    expect(g.embudo.map((x) => keys(x.ps))).toEqual([['nueva', 'queda', 'una', 'vuelve'], ['queda', 'vuelve'], ['queda']]);
    expect(g.noVolvieron.map((x) => [x.p.key, x.trajo?.key])).toEqual([['una', 'x']]); // la de ayer aún no cuenta
    expect(g.invitan.map((x) => [x.p.key, x.v])).toEqual([['x', 1]]);
    expect(g.mesesVisitas.reduce((t, m) => t + m.total, 0)).toBe(4);
  });
  it('servir y dar un paso: sin niños, y sin suponer que no está bautizado quien no lo tiene anotado', () => {
    const d = armar({ a: '1111', b: '1111', c: '1111', n: '1111' }, { a: { teams: ['X', 'Y', 'Z'], miembro: true }, n: { rangoEdad: 'Niño' } });
    const g = calcularGraficos({ ...d, fichas: new Map([['b', { bautizado: false }]]) });
    expect(g.servicio.map((x) => x.v)).toEqual([2, 0, 0, 1]);
    expect(g.pasos.map((x) => keys(x.ps))).toEqual([['b', 'c'], ['b'], ['b', 'c']]);
    expect(g.sinBautismo).toBe(2);
  });
  it('compara cada mes con el mismo mes del año anterior', () => {
    const d = armar({ a: '1'.repeat(60) });
    const g = calcularGraficos(d);
    expect(g.anual.meses.at(-1)).toMatchObject({ id: '2026-12', ahora: 1, antes: 1 });
    expect(g.anual.comparables.length).toBeGreaterThan(0);
  });
  it('sin datos no falla', () => {
    const g = calcularGraficos({ people: [], asistencia: new Map(), events: [], hoy: HOY });
    expect(g).toMatchObject({ hayRegistro: false, columnas: [], frecuencia: [], dejaron: [], menos: [], casas: [], pasos: [] });
  });
});
