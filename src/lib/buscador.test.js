import { describe, expect, it } from 'vitest';
import { buscarCanciones, buscarEventos, buscarPersonas, ordenarGrupos, personasVisibles, puntaje } from './buscador.js';

const ids = (l) => l.map((x) => x.id);
const people = [
  { key: 'g', nombre: 'Gracia', apellido: 'Pérez', familiaId: 'f1' },
  { key: 'a', nombre: 'Ana', apellido: 'Gracián', uid: 'a' },
  { key: 'i', nombre: 'Iván', apellido: 'Pérez' },
  { key: 'v', nombre: 'Vero', apellido: 'Pérez' },
  { key: 'e', nombre: 'Ejemplo', apellido: 'Pérez', ejemplo: true, uid: 'e' },
];
const estados = new Map([['i', { estado: 'inactivo' }]]);
const tipos = new Map([['v', { tipo: 'Visita' }]]);
const familias = new Map([['f1', { name: 'Soto' }]]);

describe('puntaje', () => {
  it('ordena de mejor a peor e ignora tildes, mayúsculas y el orden de las palabras', () => {
    expect(puntaje('GRACIA', 'Gracia Pérez')).toBe(0);
    expect(puntaje('perez', 'Gracia Pérez')).toBe(1);
    expect(puntaje('pérez gra', 'Gracia Pérez')).toBe(2);
    expect(puntaje('racia', 'Gracia Pérez')).toBe(3);
    expect(puntaje('soto', 'Gracia Pérez', 'Soto')).toBe(4);
    expect(puntaje('juan', 'Gracia Pérez', 'Soto')).toBeNull();
    expect(puntaje(' ¿? ', 'Gracia')).toBeNull();
  });
});

describe('personas según lo que cada uno puede ver', () => {
  it('Pastor y Administrador: todas, con los inactivos marcados y al final', () => {
    const r = buscarPersonas(personasVisibles(people, { verPersonas: true, verPrivado: true, estados, tipos }), 'perez', { familias, verPersonas: true });
    expect(ids(r)).toEqual(['g', 'v', 'i']);
    expect(r.map((x) => x.etiqueta)).toEqual(['Persona', 'Visita', 'Inactivo']);
    expect(r[0]).toMatchObject({ to: '/congrega/personas/g', detalle: 'Familia Soto' });
  });
  it('Coordinador de asistencia: sin los inactivos', () => {
    expect(ids(personasVisibles(people, { verPersonas: true, verPrivado: false, tipos, inactivos: new Set(['i']) }).map((p) => ({ id: p.key })))).toEqual(['g', 'a', 'v']);
  });
  it('Hermano: solo quienes usan la app o están en el directorio, sin saber su estado ni tipo', () => {
    const v = personasVisibles(people, { verPersonas: false, estados, tipos, directorio: new Map([['v', {}]]) });
    expect(v.map((p) => p.key)).toEqual(['a', 'v']);
    expect(v.every((p) => !p.inactivo && !p.visita)).toBe(true);
    expect(buscarPersonas(v, 'vero', {})[0].to).toBe('/congrega/directorio?q=Vero%20P%C3%A9rez');
    expect(buscarPersonas(v, 'ana', { myUid: 'a' })[0].to).toBe('/congrega/perfil');
  });
});

describe('canciones', () => {
  const songs = [
    { id: 'l', title: 'Cuán grande', content: '[G]Tu gra[C]cia me salvó' },
    { id: 's', title: 'Sublime gracia', author: 'John Newton', content: '' },
  ];
  it('primero por título o autor, después por la letra', () => {
    const r = buscarCanciones(songs, 'gracia');
    expect(ids(r)).toEqual(['s', 'l']);
    expect(r[1].detalle).toBe('“Tu gracia me salvó”');
    expect(ids(buscarCanciones(songs, 'newton'))).toEqual(['s']);
    expect(buscarCanciones(songs, 'tu')).toEqual([]);
  });
});

describe('eventos', () => {
  const ahora = new Date(2026, 11, 24, 12);
  const events = [
    { id: 'viejo', name: 'Servicio de Adoración', date: '2026-01-04' },
    { id: 'pasado', name: 'Servicio de Adoración', date: '2026-12-20' },
    { id: 'asis', name: 'Servicio de Oración', date: '2026-12-16', soloAsistencia: true },
    { id: 'lejos', name: 'Servicio de Adoración', date: '2027-01-03' },
    { id: 'cerca', name: 'Servicio de Adoración', date: '2026-12-27', time: '11:45' },
  ];
  it('próximos primero; los antiguos y los de solo asistencia no salen a todos', () => {
    expect(ids(buscarEventos(events, 'servicio', { ahora }))).toEqual(['cerca', 'lejos', 'pasado']);
  });
  it('el Coordinador de asistencia también encuentra los anteriores, en Asistencia', () => {
    const r = buscarEventos(events, 'servicio', { ahora, asisAdmin: true });
    expect(r.map((x) => x.to)).toEqual(['/eventos/cerca', '/eventos/lejos', '/eventos/pasado', '/asistencia/eventos/asis', '/asistencia/eventos/viejo']);
  });
  it('se encuentran por fecha', () => {
    expect(ids(buscarEventos(events, '27/12', { ahora }))).toEqual(['cerca']);
    expect(ids(buscarEventos(events, '27 de diciembre', { ahora }))).toEqual(['cerca']);
    expect(ids(buscarEventos(events, 'enero', { ahora }))).toEqual(['lejos']);
  });
});

it('el grupo con la mejor coincidencia va primero y los vacíos no van', () => {
  const g = ordenarGrupos([{ id: 'a', filas: [{ puntos: 4 }] }, { id: 'b', filas: [] }, { id: 'c', filas: [{ puntos: 1 }] }]);
  expect(ids(g)).toEqual(['c', 'a']);
});
