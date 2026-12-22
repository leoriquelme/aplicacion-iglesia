// Respaldo completo contra las reglas de verdad: se lee todo, se borra y se vuelve a dejar igual.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { COLECCIONES, planRestaurar } from '../src/lib/respaldo.js';
import { escribirPlan, leerIglesia, ultimoRespaldo } from '../src/lib/respaldoNube.js';

let env;
const C = 'iglesia respaldo';
beforeAll(async () => {
  // Otro proyecto: las demás pruebas limpian el suyo antes de cada caso.
  env = await initializeTestEnvironment({ projectId: 'demo-respaldo', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
afterAll(() => env.cleanup());
const cuenta = (uid) => env.authenticatedContext(uid, { email: `${uid}@gmail.com`, firebase: { sign_in_provider: 'google.com' } }).firestore();

const N = 45;
const varios = (f) => Object.fromEntries([...Array(N).keys()].map(f));
const inicial = {
  members: { ana: { key: 'ana', name: 'Ana', role: 'admin', joinedAt: 1 }, beto: { key: 'beto', name: 'Beto', role: 'admin', joinedAt: 1 } },
  people: { ana: { name: 'Ana', uid: 'ana', role: 'admin' }, beto: { name: 'Beto', uid: 'beto', role: 'admin' }, ex: { name: 'Ex', uid: 'ex', role: 'director' }, ...varios((i) => [`p${i}`, { name: `P ${i}`, uid: '', familiaId: 'f1' }]) },
  families: { f1: { name: 'Pérez' } },
  estadoPersonas: { p0: { miembro: true, estado: 'activo' } },
  clasificacionPersonas: { p0: { tipo: 'Regular' } },
  fichas: { p0: { telefono: '+569', consentimiento: true } },
  notas: { p0: { notas: 'x', notasMedicas: 'alergia' } },
  songs: { s1: { title: 'Canto', content: '[C]La', creada: Timestamp.fromMillis(5000) } },
  events: { e1: { name: 'Culto', date: '2026-01-04', items: [{ songId: 's1' }] } },
  listas: { l1: { nombre: 'Todos', tipo: 'manual', filtros: {}, incluir: ['p0'], excluir: [], por: 'ana', at: 1 } },
  asistencia: varios((i) => [`e1__p${i}`, { eventId: 'e1', personKey: `p${i}`, date: '2026-01-04', at: 1, por: 'otro', tipo: 'regular' }]),
  participations: { e1__p0: { eventId: 'e1', personKey: 'p0', name: 'P 0', role: 'Bajo', at: 1 } },
  oracion: { o1: { texto: 'x', para: 'pastores', estado: 'activa', autorUid: 'ex', at: 1, orando: {} } },
  registro: { r1: { at: 5, uid: 'ana', accion: 'Descargó un respaldo' }, r2: { at: 9, uid: 'ana', accion: 'Otra' } },
};

it('restaura todo lo borrado sin tocar roles, y respeta quién ve las notas', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'churches', C), { name: 'IGLESIA RESPALDO', ownerUid: 'ana', status: 'activa' });
    await Promise.all(Object.entries(inicial).flatMap(([c, docs]) => Object.entries(docs).map(([id, d]) => setDoc(doc(db, 'churches', C, c, id), d))));
  });
  const ana = cuenta('ana');
  const antes = await leerIglesia(ana, C, { verNotas: true, dueno: true });
  expect(Object.keys(antes).sort()).toEqual(COLECCIONES.map((c) => c.id).sort());
  expect(Object.keys(antes.asistencia)).toHaveLength(N);
  expect(await ultimoRespaldo(ana, C)).toBe(5);

  // Otro Administrador respalda sin notas ni registro, y no puede pedirlas.
  const beto = await leerIglesia(cuenta('beto'), C);
  expect(beto.notas).toBeUndefined();
  await expect(leerIglesia(cuenta('beto'), C, { verNotas: true })).rejects.toThrow();

  const restaurables = COLECCIONES.filter((c) => c.restaura).map((c) => c.id);
  await env.withSecurityRulesDisabled((ctx) => Promise.all(restaurables.flatMap((c) => Object.keys(antes[c]).filter((id) => !(c === 'people' && id === 'ana')).map((id) => deleteDoc(doc(ctx.firestore(), 'churches', C, c, id))))));

  const copia = JSON.parse(JSON.stringify(antes)); // como llega desde el archivo
  const vacio = await leerIglesia(ana, C, { verNotas: true, soloRestaurables: true });
  const r = await escribirPlan(ana, C, planRestaurar(copia, vacio, { myUid: 'ana', verNotas: true }));
  expect(r.fallas).toEqual([]);

  const despues = await leerIglesia(ana, C, { verNotas: true, dueno: true });
  for (const c of restaurables.filter((x) => !['people', 'asistencia'].includes(x))) expect(despues[c]).toEqual(antes[c]);
  expect(despues.people).toEqual({ ...antes.people, ...Object.fromEntries(Object.entries(antes.people).filter(([k]) => !['ana', 'beto'].includes(k)).map(([k, p]) => [k, { ...p, uid: '', role: 'colaborador' }])) });
  expect(Object.keys(despues.asistencia)).toHaveLength(N);
  expect(despues.asistencia.e1__p0).toEqual({ ...antes.asistencia.e1__p0, por: 'ana' });
  expect(planRestaurar(copia, despues, { modo: 'todo', myUid: 'ana', verNotas: true }).filter((g) => g.id !== 'people')).toEqual([]);
}, 30000);
