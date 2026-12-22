import { describe, expect, it } from 'vitest';
import { proximaFecha, servicioDe, servicioPorCrear, servicioPorMover, textoServicio } from './servicio.js';

const HOY = '2026-12-22'; // martes
const DOM = { dia: 0, hora: '11:45' };
const SAB = { dia: 6, hora: '19:00' };
const creado = servicioPorCrear([], DOM, HOY);

describe('día y hora del servicio', () => {
  it('sin elegir es el domingo a las 11:45', () => {
    expect(servicioDe({})).toEqual({ ...DOM, elegido: false });
    expect(servicioDe(null)).toEqual({ ...DOM, elegido: false });
    expect(servicioDe({ servicio: { dia: 9, hora: 'tarde' } })).toEqual({ ...DOM, elegido: false });
    expect(servicioDe({ servicio: SAB })).toEqual({ ...SAB, elegido: true });
    expect(textoServicio(SAB)).toBe('Sábado 19:00');
  });
  it('próxima fecha, contando hoy y pasando de mes', () => {
    expect(proximaFecha(0, HOY)).toBe('2026-12-27');
    expect(proximaFecha(2, HOY)).toBe(HOY);
    expect(proximaFecha(1, HOY)).toBe('2026-12-28');
    expect(proximaFecha(5, '2026-12-28')).toBe('2027-01-01');
  });
  it('crea el de la semana una sola vez', () => {
    expect(creado).toEqual({ id: 'culto-dominical-2026-12-27', name: 'Servicio de Adoración', tipo: 'culto', date: '2026-12-27', time: '11:45', notes: '', items: [] });
    expect(servicioPorCrear([creado], DOM, HOY)).toBe(null);
    expect(servicioPorCrear([{ id: 'x', date: '2026-12-27', name: 'Culto de Navidad' }], DOM, HOY)).toBe(null);
    expect(servicioPorCrear([{ id: 'x', date: '2026-12-27', name: 'Jóvenes' }], DOM, HOY)).toEqual(creado);
    expect(servicioPorCrear([], SAB, HOY)).toMatchObject({ date: '2026-12-26', time: '19:00' });
  });
  it('si alguien lo cambió de fecha, no lo crea encima', () => {
    expect(servicioPorCrear([{ ...creado, date: '2026-12-26' }], DOM, HOY)).toBe(null);
  });
  it('al cambiar el día, mueve el que ya estaba creado y no aparece otro', () => {
    const m = servicioPorMover([creado], DOM, SAB, HOY);
    expect(m).toMatchObject({ cambios: { date: '2026-12-26', time: '19:00' }, vacio: true });
    expect(servicioPorCrear([{ ...creado, ...m.cambios }], SAB, HOY)).toBe(null);
    // y si se arrepiente, vuelve al domingo
    expect(servicioPorMover([{ ...creado, ...m.cambios }], SAB, DOM, HOY)).toMatchObject({ cambios: { date: '2026-12-27', time: '11:45' }, vacio: true });
  });
  it('al cambiar solo la hora, cambia la hora aunque tenga canciones', () => {
    expect(servicioPorMover([{ ...creado, items: [{ songId: 'a' }] }], DOM, { dia: 0, hora: '10:00' }, HOY)).toMatchObject({ cambios: { time: '10:00' }, vacio: true });
    expect(servicioPorMover([creado], DOM, DOM, HOY)).toBe(null);
  });
  it('avisa si ya tiene canciones o notas', () => {
    expect(servicioPorMover([{ ...creado, items: [{ songId: 'a' }] }], DOM, SAB, HOY).vacio).toBe(false);
    expect(servicioPorMover([{ ...creado, notes: 'Santa Cena' }], DOM, SAB, HOY).vacio).toBe(false);
  });
  it('no toca los de hoy, los pasados ni los que alguien cambió', () => {
    expect(servicioPorMover([creado], DOM, SAB, '2026-12-27')).toBe(null);
    expect(servicioPorMover([{ ...creado, time: '10:00' }], DOM, SAB, HOY)).toBe(null);
    expect(servicioPorMover([{ ...creado, id: 'a-mano' }], DOM, SAB, HOY)).toBe(null);
    expect(servicioPorMover([creado, { id: 'x', date: '2026-12-26', name: 'Culto' }], DOM, SAB, HOY)).toBe(null);
  });
});
