import { describe, expect, it } from 'vitest';
import { cambiosUnificar, eventoNuevo, eventosParaRevertir, eventosParaUnificar, resumenPorTipo, tipoEvento, tipoSiAporta, tipoSugerido } from './eventos.js';

describe('tipos de evento', () => {
  it('usa el tipo guardado o lo deduce del nombre', () => {
    expect(tipoEvento({ tipo: 'jovenes', name: 'Culto' })).toBe('jovenes');
    expect(tipoEvento({ name: 'Servicio de Adoración' })).toBe('culto');
    expect(tipoEvento({ name: 'Reunión de Oración' })).toBe('oracion');
    expect(tipoEvento({ name: 'Encuentro juvenil' })).toBe('jovenes');
    expect(tipoEvento({ name: 'Paseo de iglesia' })).toBe('otro');
    expect(tipoEvento({})).toBe('culto');
  });
  it('sugiere culto el domingo y oración otro día', () => {
    expect(tipoSugerido('2026-11-29')).toBe('culto');
    expect(tipoSugerido('2026-11-25')).toBe('oracion');
    expect(tipoSugerido('2026-11-28', 6)).toBe('culto');
    expect(tipoSugerido('2026-11-29', 6)).toBe('oracion');
  });
  it('arma el evento nuevo con nombre por defecto', () => {
    expect(eventoNuevo({ tipo: 'oracion', nombre: ' ', fecha: '2026-11-25' })).toEqual({ name: 'Servicio de Oración', tipo: 'oracion', date: '2026-11-25', time: '', items: [] });
    expect(eventoNuevo({ tipo: 'otro', nombre: '', fecha: '2026-11-25' }).name).toBe('Evento');
    expect(eventoNuevo({ tipo: 'culto', nombre: 'Santa Cena', fecha: '2026-11-29' }).name).toBe('Santa Cena');
  });
  it('resume promedio por tipo solo con eventos con registro', () => {
    const evs = [{ id: 'a', name: 'Servicio de Adoración' }, { id: 'b', tipo: 'culto' }, { id: 'c', tipo: 'oracion' }, { id: 'd', tipo: 'jovenes' }];
    const conteo = new Map([['a', 40], ['b', 50], ['c', 12]]);
    expect(resumenPorTipo(evs, conteo)).toEqual([
      { k: 'culto', label: 'Servicio de Adoración', eventos: 2, total: 90, max: 50, promedio: 45 },
      { k: 'oracion', label: 'Servicio de Oración', eventos: 1, total: 12, max: 12, promedio: 12 },
    ]);
  });
});

describe('unificar nombres', () => {
  const evs = [
    { id: 'a', name: 'Culto dominical' },
    { id: 'b', name: 'Reunión de oración', tipo: 'oracion' },
    { id: 'c', name: 'Servicio de Adoración', tipo: 'culto' },
    { id: 'd', name: 'Escuela dominical' },
    { id: 'e', name: 'Culto', tipo: 'jovenes' },
    { id: 'f', name: 'Servicio de Oración' },
  ];
  it('elige solo adoración y oración que no estén unificados', () => {
    expect(eventosParaUnificar(evs).map((x) => [x.ev.id, x.nuevo])).toEqual([
      ['a', 'Servicio de Adoración'], ['b', 'Servicio de Oración'], ['f', 'Servicio de Oración'],
    ]);
  });
  it('guarda el nombre anterior una sola vez y es idempotente', () => {
    const [x] = eventosParaUnificar(evs);
    const c = cambiosUnificar(x);
    expect(c).toEqual({ name: 'Servicio de Adoración', tipo: 'culto', nombreAnterior: 'Culto dominical', tipoAnterior: '' });
    const hecho = { ...x.ev, ...c };
    expect(eventosParaUnificar([hecho])).toEqual([]);
    expect(eventosParaRevertir([hecho, evs[1]]).map((e) => e.id)).toEqual(['a']);
    expect(cambiosUnificar({ ev: { ...hecho, name: 'Otro nombre' }, tipo: 'culto', nuevo: 'Servicio de Adoración' })).toEqual({ name: 'Servicio de Adoración', tipo: 'culto' });
  });
});

describe('tipo junto al nombre', () => {
  it('no repite el tipo cuando el evento se llama igual', () => {
    expect(tipoSiAporta({ name: 'Servicio de Oración', tipo: 'oracion' })).toBe('');
    expect(tipoSiAporta({ name: 'Servicio de oracion ', tipo: 'oracion' })).toBe('');
    expect(tipoSiAporta({ name: 'Vigilia', tipo: 'oracion' })).toBe('Servicio de Oración');
  });
});
