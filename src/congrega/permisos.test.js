import { describe, expect, it } from 'vitest';
import { entradaPermisos, ordenRol, permisosDe, pestanasAsistencia, pestanasCongrega, puedeCambiarPerfil, rolesVisibles, vistaPorId } from './permisos.js';

describe('permisos por perfil', () => {
  it('Administrador: todo', () => {
    const p = permisosDe({ role: 'admin', esDueno: true });
    expect(p).toMatchObject({ dueno: true, admin: true, pastor: true, asisAdmin: true, marca: true, soloHoy: false, verPrivado: true });
    expect(pestanasCongrega(p)).toEqual(['inicio', 'personas', 'equipos', 'graficos', 'ajustes']);
    expect(pestanasAsistencia(p)).toEqual(['hoy', 'turnos', 'eventos']);
  });
  it('Pastor: fichas privadas y reportes, sin marcar ni ajustes', () => {
    const p = permisosDe({ role: 'colaborador', perfiles: ['pastor'] });
    expect(p).toMatchObject({ admin: false, pastor: true, marca: false, verPrivado: true, verAsistencia: true });
    expect(pestanasCongrega(p)).toEqual(['inicio', 'personas', 'equipos', 'graficos', 'ajustes']);
    expect(pestanasAsistencia(p)).toEqual([]);
  });
  it('Director musical: Congrega como hermano (no ve la lista de personas)', () => {
    const p = permisosDe({ role: 'director' });
    expect(p).toMatchObject({ verPersonas: false, verPrivado: false, marca: false, editarPersonas: false });
    expect(pestanasCongrega(p)).toEqual(['inicio', 'hermanos', 'oracion', 'perfil', 'ajustes']);
  });
  it('notas pastorales y de salud: solo Dueño y Pastores', () => {
    expect(permisosDe({ role: 'admin', esDueno: true }).verNotas).toBe(true);
    expect(permisosDe({ role: 'admin' }).verNotas).toBe(false);
    expect(permisosDe({ role: 'admin', perfiles: ['pastor'] }).verNotas).toBe(true);
    expect(permisosDe({ role: 'colaborador', perfiles: ['pastor'] }).verNotas).toBe(true);
    expect(permisosDe({ role: 'colaborador', perfiles: ['asisAdmin'] }).verNotas).toBe(false);
  });
  it('el Pastor corrige nombre, foto y familia', () => {
    expect(permisosDe({ role: 'colaborador', perfiles: ['pastor'] }).editarPersonas).toBe(true);
    expect(permisosDe({ role: 'colaborador', perfiles: ['asisAdmin'] }).editarPersonas).toBe(false);
  });
  it('Encargado de asistencia (equipo de estación): Hoy y Turnos en Asistencia; en Congrega lo del hermano', () => {
    const p = permisosDe({ role: 'miembro', enEquipo: true });
    expect(p).toMatchObject({ marca: true, soloHoy: true, verPersonas: false, verPrivado: false });
    expect(pestanasCongrega(p)).toEqual(['inicio', 'hermanos', 'oracion', 'perfil', 'ajustes']);
    expect(pestanasAsistencia(p, 'aceptado')).toEqual(['hoy', 'turnos']);
  });
  it('Invitado al equipo (aún sin aceptar): solo Hoy, para ver la invitación', () => {
    expect(pestanasAsistencia(permisosDe({ role: 'miembro' }), 'invitado')).toEqual(['hoy']);
    expect(pestanasAsistencia(permisosDe({ role: 'miembro' }))).toEqual([]);
  });
  it('Administrativo de asistencia: asistencia completa', () => {
    const p = permisosDe({ role: 'colaborador', perfiles: ['asisAdmin'] });
    expect(p).toMatchObject({ asisAdmin: true, marca: true, soloHoy: false, verPrivado: false });
  });
  it('Miembro y Colaborador: Inicio del hermano y su ficha', () => {
    expect(pestanasCongrega(permisosDe({ role: 'miembro' }))).toEqual(['inicio', 'hermanos', 'oracion', 'perfil', 'ajustes']);
    expect(pestanasCongrega(permisosDe({ role: 'colaborador' }))).toEqual(['inicio', 'hermanos', 'oracion', 'perfil', 'ajustes']);
  });
  it('solo el Súper admin cambia Administradores; al Súper admin nadie', () => {
    const admin = permisosDe({ role: 'admin' }); const dueno = permisosDe({ role: 'admin', esDueno: true });
    expect(puedeCambiarPerfil(admin, { role: 'admin' })).toBe(false);
    expect(puedeCambiarPerfil(dueno, { role: 'admin' })).toBe(true);
    expect(puedeCambiarPerfil(dueno, { role: 'admin', esDueno: true })).toBe(false);
    expect(puedeCambiarPerfil(admin, { role: 'colaborador' })).toBe(true);
    expect(puedeCambiarPerfil(permisosDe({ role: 'director' }), { role: 'colaborador' })).toBe(false);
  });
});

describe('ver la app como otro perfil', () => {
  it('el Dueño viendo como Hermano tiene las pestañas del hermano y no es dueño', () => {
    const v = vistaPorId('colaborador');
    const e = entradaPermisos({ role: v.role, misPerfiles: v.perfiles, vistaComo: v, church: { ownerUid: 'ana' }, myUid: 'ana' }, false);
    expect(e.esDueno).toBe(false);
    expect(pestanasCongrega(permisosDe(e))).toEqual(['inicio', 'hermanos', 'oracion', 'perfil', 'ajustes']);
  });
  it('como Encargado de asistencia puede entrar a Asistencia aunque no esté en el equipo', () => {
    const v = vistaPorId('encargado');
    expect(pestanasAsistencia(permisosDe(entradaPermisos({ role: v.role, misPerfiles: v.perfiles, vistaComo: v }, false)))).toContain('hoy');
  });
  it('sin "ver como" queda igual que antes', () => {
    expect(entradaPermisos({ role: 'admin', church: { ownerUid: 'ana' }, myUid: 'ana' }, true)).toEqual({ role: 'admin', perfiles: [], enEquipo: true, esDueno: true, soloLectura: false });
  });
  it('con el plan vencido se sigue viendo todo, pero no se edita', () => {
    const p = permisosDe({ role: 'admin', esDueno: true, soloLectura: true });
    expect(p).toMatchObject({ verPrivado: true, verNotas: true, verAsistencia: true, editarPersonas: false, editarFicha: false });
  });
});

describe('roles que ven los demás', () => {
  it('muestra el rol verdadero y deja Hermano solo a quien no tiene otro', () => {
    expect(rolesVisibles({ role: 'admin', esDueno: true, perfiles: ['pastor'] })).toEqual(['dueno']);
    expect(rolesVisibles({ role: 'colaborador', perfiles: ['pastor'] })).toEqual(['pastor']);
    expect(rolesVisibles({ role: 'director', perfiles: ['asisAdmin'], enEquipo: true })).toEqual(['director', 'asisAdmin', 'asistencia']);
    expect(rolesVisibles({ role: 'miembro' })).toEqual(['colaborador']);
  });
  it('el pastor va antes que el director y los hermanos al final', () => {
    const r = [['colaborador'], ['director'], ['dueno'], ['pastor']].sort((a, b) => ordenRol(a) - ordenRol(b));
    expect(r.flat()).toEqual(['dueno', 'pastor', 'director', 'colaborador']);
  });
});
