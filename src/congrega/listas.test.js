import { describe, expect, it } from 'vitest';
import { cumple, destinatarios, enGrupos, enlaceGmail, enlaceMailto, limpiarLista, personasDe, resumenFiltros } from './listas.js';

const hoy = new Date('2026-12-10T12:00:00');
const people = [
  { key: 'a', nombre: 'Ana', miembro: true, tipo: 'Activo', rangoEdad: 'Adulto', teams: ['Alabanza'], familiaId: 'f1', rolFamilia: 'Contacto principal' },
  { key: 'b', nombre: 'Beto', miembro: false, tipo: 'Regular', rangoEdad: 'Joven', familiaId: 'f1', rolFamilia: 'Hijo/a' },
  { key: 'c', nombre: 'Caro', miembro: true, estado: 'inactivo', tipo: 'Activo', rangoEdad: 'Adulto' },
  { key: 'd', nombre: 'Dani', tipo: 'Visita' },
  { key: 'e', nombre: 'Eli', miembro: true, tipo: 'Ocasional', rangoEdad: 'Niño' },
];
const fichas = new Map([['a', { email: 'ana@x.cl', genero: 'Femenino' }], ['b', { email: 'ANA@x.cl' }], ['e', { email: 'eli@x.cl', noCorreos: true }]]);
const asistencia = [{ personKey: 'a', date: '2026-12-06' }, { personKey: 'b', date: '2026-09-01' }, { personKey: 'e', date: '2026-11-29' }];

describe('listas', () => {
  it('lista automática: activos, sin visitas', () => {
    expect(personasDe({ tipo: 'auto', filtros: {} }, { people, fichas, asistencia, hoy }).map((p) => p.key)).toEqual(['a', 'b', 'e']);
  });
  it('miembros que vinieron en 8 semanas', () => {
    const l = { tipo: 'auto', filtros: { miembro: 'si', asistencia: 'vino', semanas: 8 } };
    expect(personasDe(l, { people, fichas, asistencia, hoy }).map((p) => p.key)).toEqual(['a', 'e']);
  });
  it('no vienen hace 8 semanas', () => {
    const l = { tipo: 'auto', filtros: { asistencia: 'novino', semanas: 8 } };
    expect(personasDe(l, { people, fichas, asistencia, hoy }).map((p) => p.key)).toEqual(['b']);
  });
  it('edad, género, ministerio y uno por familia', () => {
    expect(cumple(people[1], { edades: ['Joven'] })).toBe(true);
    expect(cumple(people[0], { edades: ['Joven'] })).toBe(false);
    expect(cumple(people[0], { generos: ['Femenino'] }, { ficha: fichas.get('a') })).toBe(true);
    expect(cumple(people[1], { generos: ['Femenino'] }, { ficha: fichas.get('b') })).toBe(false);
    expect(cumple(people[0], { ministerios: ['Alabanza'] })).toBe(true);
    expect(cumple(people[1], { soloContacto: true })).toBe(false);
    expect(cumple(people[4], { soloContacto: true })).toBe(true);
  });
  it('visitas solo si se piden', () => {
    expect(cumple(people[3], { habitual: ['Visita'] })).toBe(true);
  });
  it('manual con incluir y excluir', () => {
    expect(personasDe({ tipo: 'manual', incluir: ['c', 'd'] }, { people }).map((p) => p.key)).toEqual(['c', 'd']);
    expect(personasDe({ tipo: 'auto', filtros: {}, incluir: ['c'], excluir: ['a'] }, { people, fichas, asistencia, hoy }).map((p) => p.key)).toEqual(['b', 'c', 'e']);
  });
  it('destinatarios: sin repetir, sin correo y no quieren', () => {
    const r = destinatarios(people.slice(0, 5), fichas, new Map([['c', { email: 'caro@gmail.com' }]]));
    expect(r.reciben.map((x) => x.email)).toEqual(['ana@x.cl', 'caro@gmail.com']);
    expect(r.sinCorreo.map((p) => p.key)).toEqual(['d']);
    expect(r.noQuieren.map((p) => p.key)).toEqual(['e']);
  });
  it('grupos y enlaces', () => {
    const muchos = Array.from({ length: 200 }, (_, i) => `persona${i}@correo.cl`);
    const g = enGrupos(muchos);
    expect(g.flat()).toEqual(muchos);
    g.forEach((x) => expect(x.length).toBeLessThanOrEqual(90));
    const u = enlaceGmail({ para: 'yo@x.cl', cco: ['a@x.cl', 'b@x.cl'], asunto: 'Hola & chao', mensaje: 'Línea 1\nLínea 2' });
    const q = new URL(u).searchParams;
    expect(q.get('bcc')).toBe('a@x.cl,b@x.cl');
    expect(q.get('su')).toBe('Hola & chao');
    expect(q.get('body')).toBe('Línea 1\nLínea 2');
    expect(enlaceMailto({ cco: ['a@x.cl'], asunto: 'Hola' })).toBe('mailto:?bcc=a%40x.cl&subject=Hola');
  });
  it('limpiar y resumir', () => {
    const l = limpiarLista({ nombre: '  Jóvenes ', tipo: 'auto', filtros: { semanas: 3, miembro: 'x', edades: ['Joven'] }, incluir: ['a', 'a'] }, 'u1');
    expect(l.nombre).toBe('Jóvenes');
    expect(l.filtros.semanas).toBe(8);
    expect(l.filtros.miembro).toBe('');
    expect(l.incluir).toEqual(['a']);
    expect(resumenFiltros(l.filtros)).toEqual(['Edad: Joven']);
  });
});
