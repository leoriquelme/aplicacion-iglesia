import { describe, expect, it } from 'vitest';
import { cuandoEs, respuesta, servicioPorConfirmar, textoTotales, textoTrae, totales } from './confirmar.js';

const jueves = new Date(2026, 11, 24, 20, 0);
const culto = (id, date, time = '11:45') => ({ id, name: 'Servicio de Adoración', tipo: 'culto', date, time });

describe('¿vienes el domingo?', () => {
  it('pregunta por el próximo Servicio de Adoración, no por otros eventos', () => {
    const evs = [culto('b', '2027-01-03'), { id: 'o', name: 'Servicio de Oración', date: '2026-12-25' }, culto('a', '2026-12-27'), culto('v', '2026-12-20')];
    expect(servicioPorConfirmar(evs, jueves).id).toBe('a');
    expect(servicioPorConfirmar([], jueves)).toBe(null);
  });
  it('cuando el servicio ya empezó, pasa al siguiente', () => {
    const evs = [culto('a', '2026-12-27'), culto('b', '2027-01-03')];
    expect(servicioPorConfirmar(evs, new Date(2026, 11, 27, 11, 0)).id).toBe('a');
    expect(servicioPorConfirmar(evs, new Date(2026, 11, 27, 12, 0)).id).toBe('b');
  });
  it('dice el día real del servicio', () => {
    expect(cuandoEs('2026-12-24', jueves)).toBe('hoy');
    expect(cuandoEs('2026-12-25', jueves)).toBe('mañana');
    expect(cuandoEs('2026-12-26', jueves)).toBe('el sábado');
    expect(cuandoEs('2026-12-27', jueves)).toBe('el domingo');
    expect(cuandoEs('2027-01-03', jueves)).toBe('el domingo 3 de enero');
  });
  it('quien no va no trae a nadie, y hay un máximo', () => {
    expect(respuesta(culto('a', '2026-12-27'), 'u', { va: false, ninos: 3 }, 1)).toEqual({ eventId: 'a', uid: 'u', date: '2026-12-27', va: false, adultos: 0, ninos: 0, at: 1 });
    expect(respuesta(culto('a', '2026-12-27'), 'u', { va: true, adultos: 99, ninos: -2 }, 1)).toMatchObject({ adultos: 15, ninos: 0 });
  });
  it('suma a cada uno y a los que trae', () => {
    const t = totales([{ va: true, adultos: 1, ninos: 2 }, { va: true, adultos: 0, ninos: 0 }, { va: false, adultos: 0, ninos: 0 }]);
    expect(t).toEqual({ personas: 5, ninos: 2 });
    expect(textoTotales(t)).toBe('5 confirmados · 2 son niños');
    expect(textoTotales({ personas: 1, ninos: 0 })).toBe('1 confirmado');
    expect(textoTrae({ adultos: 1, ninos: 2 })).toBe('1 adulto y 2 niños');
  });
});
