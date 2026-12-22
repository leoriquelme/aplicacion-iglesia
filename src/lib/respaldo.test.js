import { describe, expect, it } from 'vitest';
import { armarRespaldo, nombreArchivo, personasCsv } from './respaldo.js';

describe('respaldo', () => {
  it('canciones y eventos quedan arriba, para poder restaurarlos', () => {
    const r = armarRespaldo({ iglesia: 'X', datos: { songs: [{ id: 'a' }], events: [], people: [{ id: 'p' }] }, faltan: ['notas'] });
    expect(r.songs).toHaveLength(1);
    expect(r.datos).toEqual({ people: [{ id: 'p' }] });
    expect(r.faltan).toEqual(['notas']);
  });
  it('nombre del archivo', () => {
    expect(nombreArchivo('respaldo', 'IGLESIA X', 'json', new Date('2027-01-02T12:00:00Z'))).toBe('respaldo-iglesia-x-2027-01-02.json');
  });
  it('junta los datos de cada persona en una fila', () => {
    const csv = personasCsv({
      people: [{ id: 'p', name: 'Ana Paz', nombre: 'Ana', apellido: 'Paz; "Soto"', familiaId: 'f', teams: ['Coro'] }],
      fichas: [{ id: 'p', telefono: '+56 9 1234 5678', email: '=1+1' }], families: [{ id: 'f', name: 'Paz' }],
      estadoPersonas: [{ id: 'p', miembro: true, estado: 'inactivo' }], clasificacionPersonas: [{ id: 'p', tipo: 'Regular' }],
      asistencia: [{ id: '1', personKey: 'p' }, { id: '2', personKey: 'p' }, { id: '3', personKey: 'otro' }],
    });
    const [cab, fila] = csv.split('\r\n');
    expect(cab.startsWith('﻿Nombre;Apellidos;Celular')).toBe(true);
    expect(fila).toContain('Ana;"Paz; ""Soto""";+56 9 1234 5678;\'=1+1');
    expect(fila).toContain('Paz;;Coro;Sí;inactivo;Regular');
    expect(fila.endsWith(';2')).toBe(true);
  });
});
