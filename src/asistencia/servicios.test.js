import { describe, expect, it } from 'vitest';
import { MAX_SERVICIOS_DIA, serviciosDelDia } from './servicios.js';

describe('serviciosDelDia', () => {
  const events = [
    { id: 'a', date: '2026-11-29', time: '18:00', name: 'Oración' },
    { id: 'b', date: '2026-11-29', time: '10:00', name: 'Escuela dominical' },
    { id: 'c', date: '2026-11-29', time: '11:45', name: 'Servicio de Adoración' },
    { id: 'd', date: '2026-11-28', time: '19:00', name: 'Jóvenes' },
  ];
  it('muestra solo los de ese día, por hora y como máximo 2', () => {
    expect(MAX_SERVICIOS_DIA).toBe(2);
    expect(serviciosDelDia(events, '2026-11-29').map((e) => e.id)).toEqual(['b', 'c']);
  });
  it('sin servicios ese día, lista vacía', () => {
    expect(serviciosDelDia(events, '2026-11-30')).toEqual([]);
    expect(serviciosDelDia(undefined, '2026-11-30')).toEqual([]);
  });
});
