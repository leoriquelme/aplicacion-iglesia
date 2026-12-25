import { describe, expect, it } from 'vitest';
import { copiarPrograma, eventLines, horario, limpiarMinutos, servicioAnterior } from './evento.js';

const songs = [{ id: 's1', title: 'A' }];
const parte = (label, min) => ({ type: 'text', label, detail: 'Ana', ...(min ? { min } : {}) });
const armar = (time, items) => { const ev = { time, items }; return horario(ev, eventLines(ev, songs)); };

describe('horario del servicio', () => {
  it('suma los minutos desde la hora de inicio', () => {
    expect(armar('11:45', [parte('Bienvenida', 5), { songId: 's1', min: 10 }, parte('Predicación', 40)]))
      .toEqual({ horas: ['11:45', '11:50', '12:00'], fin: '12:40' });
  });
  it('no inventa la hora de lo que viene después de una parte sin minutos', () => {
    expect(armar('11:00', [parte('Bienvenida', 5), parte('Oración'), parte('Predicación', 40)]))
      .toEqual({ horas: ['11:00', '11:05', ''], fin: '' });
  });
  it('sin minutos o sin hora de inicio no hay horario', () => {
    expect(armar('11:00', [parte('Bienvenida')])).toEqual({ horas: [''], fin: '' });
    expect(armar('', [parte('Bienvenida', 5)])).toEqual({ horas: [''], fin: '' });
  });
  it('pasa la medianoche', () => {
    expect(armar('23:50', [parte('Vigilia', 20)]).fin).toBe('00:10');
  });
  it('minutos: entero, con tope, o vacío', () => {
    expect(['', '0', '-3', 'x', '7.6', '999'].map(limpiarMinutos)).toEqual([null, null, null, null, 8, 240]);
  });
});

describe('partir del servicio anterior', () => {
  const ev = { id: 'b', date: '2026-12-27' };
  it('elige el más cercano hacia atrás con programa', () => {
    const lleno = { items: [parte('Oración')] };
    const lista = [
      { id: 'a', date: '2026-12-13', ...lleno }, { id: 'c', date: '2026-12-20', ...lleno },
      { id: 'v', date: '2026-12-24', items: [] }, { id: 'd', date: '2027-01-03', ...lleno }, ev,
    ];
    expect(servicioAnterior(ev, lista).id).toBe('c');
    expect(servicioAnterior(ev, [ev])).toBeNull();
  });
  it('copia minutos, tono y orden, pero no a las personas', () => {
    const items = [parte('Oración', 5), { songId: 's1', transpose: 2, order: ['CORO 1'], min: 5, quien: 'Ana' }];
    expect(copiarPrograma(items)).toEqual([
      { type: 'text', label: 'Oración', detail: '', min: 5 }, { songId: 's1', transpose: 2, order: ['CORO 1'], min: 5 },
    ]);
    expect(copiarPrograma(items, { canciones: false })).toHaveLength(1);
  });
});
