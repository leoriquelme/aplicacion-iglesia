// Respaldo completo contra el emulador, con las reglas de verdad: npm run test:rules
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { leerRespaldo } from '../src/lib/respaldo.js';
import { cargarRespaldo, crearRespaldo, revisarRespaldo } from '../src/lib/respaldoNube.js';

let env;
const C = 'gracia';
const iglesia = { id: C, name: 'GRACIA' };
const N = 40; // más personas y eventos de los que caben en las revisiones de un solo envío
const foto = `data:image/jpeg;base64,${'A'.repeat(50000)}`;

beforeAll(async () => {
  // Otro proyecto que reglas.test.js: así no se borran los datos entre ellos.
  env = await initializeTestEnvironment({
    projectId: 'demo-respaldo',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

const cuenta = (uid) => env.authenticatedContext(uid, { email: `${uid}@gmail.com`, email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore();
const sinReglas = (f) => env.withSecurityRulesDisabled((ctx) => f(ctx.firestore()));

const DATOS = {
  members: { ana: { key: 'ana', name: 'Ana', role: 'admin', joinedAt: 1 }, beto: { key: 'beto', name: 'Beto', role: 'director', joinedAt: 1 }, adm: { key: 'adm', name: 'Adm', role: 'admin', joinedAt: 1 } },
  people: {
    ana: { name: 'Ana', uid: 'ana', role: 'admin', lastSeen: 1 }, beto: { name: 'Beto', uid: 'beto', role: 'director', lastSeen: 1, familyId: 'f1' }, adm: { name: 'Adm', uid: 'adm', role: 'admin', lastSeen: 1 },
    ...Object.fromEntries(Array.from({ length: N }, (_, i) => [`p${i}`, { name: `Persona ${i}`, uid: '', role: 'colaborador', photo: foto }])),
  },
  families: { f1: { name: 'Soto' } },
  estadoPersonas: { p0: { miembro: true, estado: 'activo' } },
  clasificacionPersonas: { p0: { tipo: 'Regular' } },
  fichas: { p0: { telefono: '+56 9 1111 1111' }, beto: { telefono: '+56 9 2222 2222' } },
  notas: { p0: { notas: 'Visitar', notasMedicas: '' } },
  songs: { s1: { title: 'Cuán grande', content: '[G]Hola' } },
  events: Object.fromEntries(Array.from({ length: N }, (_, i) => [`e${i}`, { name: 'Servicio', date: '2026-11-01', items: [{ songId: 's1' }] }])),
  asistencia: Object.fromEntries(Array.from({ length: N * 3 }, (_, i) => {
    const e = `e${i % N}`; const p = `p${(i + Math.floor(i / N)) % N}`;
    return [`${e}__${p}`, { eventId: e, personKey: p, date: '2026-11-01', at: 5, por: 'beto', tipo: 'regular' }];
  })),
  participations: { e0__beto: { eventId: 'e0', personKey: 'beto', name: 'Beto', role: 'Guitarra', date: '2026-11-01', at: 5 } },
  turnosEstacion: { e0__beto: { eventId: 'e0', uid: 'beto', nombre: 'Beto', date: '2026-11-01', estado: 'aprobado', at: 5, por: 'ana' } },
  listas: { l1: { nombre: 'Jóvenes', tipo: 'manual', filtros: {}, incluir: ['p0'], excluir: [], por: 'ana', at: 5 } },
  envios: { v1: { listaId: 'l1', lista: 'Jóvenes', asunto: 'Hola', n: 1, por: 'beto', porNombre: 'Beto', at: 5 } },
  avisos: { a1: { titulo: 'Aviso', texto: 'x', hasta: '2026-12-31', at: 5 } },
  equipoEstacion: { beto: { estado: 'aceptado', por: 'ana', at: 5 } },
  cuentas: { beto: { email: 'b@gmail.com', nombre: 'B', at: 5 } },
  directorio: { beto: { telefono: '1', email: '', at: 5 } },
  oracion: { o1: { texto: 'Orar', para: 'pastores', estado: 'activa', autorUid: 'beto', autor: 'Beto', at: 5, orando: {} } },
  registro: { r1: { at: 5, uid: 'ana', nombre: 'Ana', accion: 'x' } },
};
const CARGABLES = ['people', 'families', 'estadoPersonas', 'clasificacionPersonas', 'fichas', 'notas', 'songs', 'events', 'asistencia', 'participations', 'turnosEstacion', 'listas', 'envios', 'avisos'];

const sembrar = (db) => Promise.all([
  setDoc(doc(db, 'churches', C), { name: 'GRACIA', ownerUid: 'ana', status: 'activa', accessCode: 'ABCDEF', logo: 'data:image/jpeg;base64,AAAA', createdAt: new Date(1000) }),
  ...Object.entries(DATOS).map(async ([col, docs]) => {
    const b = writeBatch(db);
    Object.entries(docs).forEach(([id, d]) => b.set(doc(db, 'churches', C, col, id), d));
    await b.commit();
  }),
]);
const todo = async (col) => {
  let r;
  await sinReglas(async (db) => { r = Object.fromEntries((await getDocs(collection(db, 'churches', C, col))).docs.map((d) => [d.id, d.data()])); });
  return r;
};
const borrar = (cols) => sinReglas(async (db) => {
  for (const col of cols) await Promise.all((await getDocs(collection(db, 'churches', C, col))).docs.map((d) => deleteDoc(d.ref)));
});
/** Igual que la app: pasa por el texto del archivo. */
const archivo = async (uid = 'ana') => JSON.stringify(await crearRespaldo(cuenta(uid), C));
const cargar = async (texto, opciones, uid = 'ana') => {
  const db = cuenta(uid); const r = leerRespaldo(texto, iglesia);
  return cargarRespaldo(db, C, await revisarRespaldo(db, C, r, uid), r, opciones);
};

beforeEach(async () => { await env.clearFirestore(); await sinReglas(sembrar); });

describe('respaldo completo', () => {
  it('el Dueño se lleva todo', async () => {
    const r = JSON.parse(await archivo());
    expect(r.sinPermiso).toEqual([]);
    Object.entries(DATOS).forEach(([col, docs]) => expect(r.datos[col], col).toEqual(docs));
    expect(r.iglesia.createdAt).toEqual({ __fecha: 1000 });
  });
  it('otro Administrador recibe el aviso de lo que no puede ver', async () => {
    const r = JSON.parse(await archivo('adm'));
    expect(r.sinPermiso.sort()).toEqual(['notas', 'registro']);
    expect(Object.keys(r.datos.asistencia)).toHaveLength(N * 3);
  });
  it('si se pierde todo menos los accesos, se recupera igual', async () => {
    const texto = await archivo();
    await borrar(CARGABLES);
    await sinReglas((db) => setDoc(doc(db, 'churches', C), { name: 'GRACIA', ownerUid: 'ana', status: 'activa' }));
    const r = await cargar(texto);
    expect(r.fallas).toEqual({});
    for (const col of CARGABLES) {
      const esperado = structuredClone(DATOS[col]);
      if (col === 'asistencia' || col === 'envios') Object.values(esperado).forEach((d) => { d.por = 'ana'; });
      expect(await todo(col), col).toEqual(esperado);
    }
    await sinReglas(async (db) => expect((await getDoc(doc(db, 'churches', C))).data().logo).toBe('data:image/jpeg;base64,AAAA'));
    // Repetirlo no escribe nada más.
    expect((await cargar(texto, { reemplazar: true })).hechos).toBe(0);
  }, 60000);
  it('por defecto solo recupera lo que falta; reemplazar vuelve atrás; nunca borra lo nuevo', async () => {
    const texto = await archivo();
    await sinReglas(async (db) => {
      await setDoc(doc(db, 'churches', C, 'songs', 's1'), { title: 'Cambiada' });
      await setDoc(doc(db, 'churches', C, 'songs', 'nueva'), { title: 'Nueva' });
      await deleteDoc(doc(db, 'churches', C, 'families', 'f1'));
    });
    expect((await cargar(texto)).hechos).toBe(1);
    expect((await todo('songs')).s1.title).toBe('Cambiada');
    expect(await todo('families')).toEqual(DATOS.families);
    expect((await cargar(texto, { reemplazar: true })).hechos).toBe(1);
    expect(await todo('songs')).toEqual({ ...DATOS.songs, nueva: { title: 'Nueva' } });
  });
  it('quien ya no pertenece vuelve sin cuenta ni acceso', async () => {
    const texto = await archivo();
    await sinReglas(async (db) => { await deleteDoc(doc(db, 'churches', C, 'members', 'beto')); await deleteDoc(doc(db, 'churches', C, 'people', 'beto')); });
    await cargar(texto);
    expect((await todo('people')).beto).toMatchObject({ name: 'Beto', uid: '', role: 'colaborador', familyId: 'f1' });
    expect((await todo('members')).beto).toBeUndefined();
  });
  it('un dato que las reglas rechazan no bota al resto', async () => {
    const r = JSON.parse(await archivo());
    r.datos.families = { mala: { name: '' }, buena: { name: 'Rojas' } };
    const res = await cargar(JSON.stringify(r));
    expect(res.fallas).toEqual({ families: 1 });
    expect((await todo('families')).buena).toEqual({ name: 'Rojas' });
  });
  it('un Hermano o un Director no puede sacar los datos privados', async () => {
    const r = JSON.parse(await archivo('beto'));
    expect(r.sinPermiso).toEqual(expect.arrayContaining(['fichas', 'notas', 'estadoPersonas', 'cuentas', 'listas', 'registro']));
  });
});
