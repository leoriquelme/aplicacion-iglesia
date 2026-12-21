import { describe, expect, it } from 'vitest';
import { deMiIglesiaSinVolver, limiteSinVolver, noVolvio, vecesPorPersona } from './sinVolver.js';

const hoy = '2026-12-21';
const vino = (personKey, ...fechas) => fechas.map((date) => ({ personKey, date, eventId: `ev-${date}` }));
const veces = vecesPorPersona([
  ...vino('antigua', '2026-10-04'), ...vino('reciente', '2026-12-20'), ...vino('dos', '2026-10-04', '2026-10-11'),
  ...vino('justo', '2026-11-30'), ...vino('miembro', '2026-10-04'), ...vino('cuenta', '2026-10-04'),
  ...vino('sirve', '2026-10-04'), ...vino('visita', '2026-10-04'), ...vino('sacada', '2026-10-04'),
]);

describe('vinieron una vez y no volvieron', () => {
  it('el plazo son 3 semanas, también al cruzar de año', () => {
    expect(limiteSinVolver(hoy)).toBe('2026-11-30');
    expect(limiteSinVolver('2027-01-10')).toBe('2026-12-20');
  });
  it('quien vino hace poco, vino dos veces o no tiene asistencia no cuenta', () => {
    const r = (key) => noVolvio({ key }, veces, hoy);
    expect(['antigua', 'justo', 'reciente', 'dos', 'sin-datos'].filter(r)).toEqual(['antigua', 'justo']);
  });
  it('de Mi iglesia no propone a miembros, cuentas, ministerios, visitas ni sacados', () => {
    const people = [
      { key: 'antigua', tipo: 'Ocasional' }, { key: 'miembro', miembro: true }, { key: 'cuenta', uid: 'u1' },
      { key: 'sirve', teams: ['Alabanza'] }, { key: 'visita', tipo: 'Visita' }, { key: 'sacada', estado: 'inactivo' },
      { key: 'reciente' }, { key: 'dos' }, { key: 'sin-datos' },
    ];
    expect(deMiIglesiaSinVolver(people, veces, hoy).map((p) => p.key)).toEqual(['antigua']);
  });
});
