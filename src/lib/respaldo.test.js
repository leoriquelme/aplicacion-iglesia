import { describe, expect, it } from 'vitest';
import { cifrar, descifrar, leerArchivo, planRestaurar, tocaRespaldar } from './respaldo.js';

const datos = { fecha: '2026-12-22T12:00:00.000Z', iglesia: { id: 'gracia', name: 'GRACIA' }, colecciones: { people: { a: { name: 'Ñandú Pérez' } } } };

describe('archivo de respaldo', () => {
  it('se abre con la clave y no deja ver los datos sin ella', async () => {
    const texto = await cifrar(datos, 'clave-larga');
    expect(texto).not.toContain('Pérez');
    const r = leerArchivo(texto);
    expect(r.cifrado).toBe(true);
    expect(await descifrar(r.archivo, 'clave-larga')).toEqual(datos);
    await expect(descifrar(r.archivo, 'otra-clave')).rejects.toThrow('clave no es correcta');
  });
  it('pide una clave de 8 o más', async () => { await expect(cifrar(datos, 'corta')).rejects.toThrow('al menos 8'); });
  it('lee los respaldos antiguos y rechaza otros archivos', () => {
    expect(leerArchivo('{"songs":[{"id":"s1","title":"X"}],"events":[]}').datos.colecciones).toEqual({ songs: { s1: { title: 'X' } }, events: {} });
    expect(() => leerArchivo('hola')).toThrow('no es un respaldo');
    expect(() => leerArchivo('{"a":1}')).toThrow('no es un respaldo');
    expect(() => leerArchivo('{"app":"iglesia-respaldo","version":9}')).toThrow('más nueva');
  });
});

describe('planRestaurar', () => {
  const de = (plan, id) => Object.fromEntries(plan.find((g) => g.id === id)?.docs || []);
  it('por defecto solo recupera lo que falta', () => {
    const plan = planRestaurar({ songs: { a: { t: 1 }, b: { t: 1 } } }, { songs: { a: { t: 2 } } });
    expect(de(plan, 'songs')).toEqual({ b: { t: 1 } });
  });
  it('"todo" vuelve atrás lo cambiado y salta lo que está igual', () => {
    const plan = planRestaurar({ songs: { a: { t: 1 }, b: { x: 1, y: 2 } } }, { songs: { a: { t: 2 }, b: { y: 2, x: 1 }, nueva: {} } }, { modo: 'todo' });
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ nuevos: 0, cambiados: 1, docs: [['a', { t: 1 }]] });
  });
  it('no cambia el rol ni la cuenta; quien ya salió vuelve como ficha sin cuenta', () => {
    const plan = planRestaurar(
      { people: { u1: { name: 'Ana', uid: 'u1', role: 'admin' }, u2: { name: 'Juan', uid: 'u2', role: 'admin' } } },
      { people: { u1: { name: 'Anita', uid: 'u1', role: 'colaborador', lastSeen: 9 } } }, { modo: 'todo' },
    );
    expect(de(plan, 'people')).toEqual({ u1: { name: 'Ana', uid: 'u1', role: 'colaborador', lastSeen: 9 }, u2: { name: 'Juan', uid: '', role: 'colaborador' } });
  });
  it('las fichas antiguas pasan su estado y tipo a su lugar', () => {
    const plan = planRestaurar({ people: { a: { name: 'A', estado: 'inactivo', tipo: 'Visita' } } }, {});
    expect(de(plan, 'people').a).toEqual({ name: 'A', uid: '', role: 'colaborador' });
    expect(de(plan, 'estadoPersonas').a).toEqual({ estado: 'inactivo' });
    expect(de(plan, 'clasificacionPersonas').a).toEqual({ tipo: 'Visita' });
  });
  it('la asistencia va a nombre de quien restaura y se salta si no hay persona o evento', () => {
    const a = (p, e) => ({ personKey: p, eventId: e, at: 1, por: 'viejo' });
    const r = { people: { p: { name: 'P' } }, events: { e: {} }, asistencia: { e__p: a('p', 'e'), e__x: a('x', 'e'), z__p: a('p', 'z') } };
    expect(de(planRestaurar(r, {}, { myUid: 'yo' }), 'asistencia')).toEqual({ e__p: { ...a('p', 'e'), por: 'yo' } });
    expect(planRestaurar({ asistencia: r.asistencia }, r, { myUid: 'yo', modo: 'todo' })).toEqual([]);
  });
  it('las notas pastorales solo si las puede ver', () => {
    const r = { notas: { a: { notas: 'x' } } };
    expect(planRestaurar(r, {})).toEqual([]);
    expect(planRestaurar(r, {}, { verNotas: true })).toHaveLength(1);
  });
});

it('avisa al mes, o si nunca se respaldó', () => {
  const dia = 86400000;
  expect(tocaRespaldar(0)).toBe(Infinity);
  expect(tocaRespaldar(100 * dia, 129 * dia)).toBe(null);
  expect(tocaRespaldar(100 * dia, 130 * dia)).toBe(30);
});
