// Datos de Congrega: se apoyan en la misma iglesia de Adora (personas, eventos, miembros)
// y agregan familias, fichas privadas (Administrador y Pastor), notas sensibles aparte y asistencia.
// Qué ve cada uno lo decide permisos.js (y lo hacen cumplir las reglas de Firebase).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocFromServer, getDocs, getDocsFromServer, onSnapshot, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import { fusionarDatos } from './importarPco.js';
import { compararPerfiles, ordenarUnion, personaUnida } from './unir.js';
import { entradaPermisos, permisosDe } from './permisos.js';
import { registrar, useEquipoEstacion } from './estacion.jsx';
import { cambioVisible, conOcultos } from './ocultos.js';
import { DONDE_QUEDAN, quienesSalieron } from './salieron.js';

const Ctx = createContext(null);
/** Campos que ya no van en la ficha visible (people/): viven en estadoPersonas/ y clasificacionPersonas/. */
const CAMPOS_PRIVADOS = ['miembro', 'estado', 'motivoInactivo', 'fechaInactivo', 'tipo'];

export const TIPOS = ['Activo', 'Regular', 'Ocasional', 'Visita'];
/** Cómo se lee la asistencia habitual: "Activo" se confundía con el estado Activo/Inactivo. Se guarda igual. */
export const nombreTipo = (t) => (t === 'Activo' ? 'Viene siempre' : t || '');
export const RANGOS = ['Bebé', 'Niño', 'Adolescente', 'Joven', 'Adulto', 'Adulto Mayor'];
export const CIVIL = ['Soltero/a', 'Casado/a', 'Novios / con pareja', 'Conviviente civil', 'Separado/a / Divorciado/a', 'Viudo/a'];
export const ROLES_FAMILIA = ['Contacto principal', 'Cónyuge', 'Hijo/a', 'Otro'];

export const activo = (p) => p.estado !== 'inactivo';
/** Claves de quienes están inactivos: el estado privado manda; las fichas antiguas todavía lo traen en la visible. */
export const clavesInactivas = (estados, people = []) => [...new Set([...estados.keys(), ...people.map((p) => p.key)])]
  .filter((k) => (estados.get(k) || people.find((p) => p.key === k))?.estado === 'inactivo').sort();
export const esMiembro = (p) => p.miembro === true;
export const nombreDe = (p) => (p ? ([p.nombre, p.apellido].filter(Boolean).join(' ') || p.name || 'Sin nombre') : '');
export const asistenciaId = (eventId, key) => `${eventId}__${key}`;
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function CongregaProvider({ children }) {
  const store = useStore();
  const { churchId, role, myUid, people: peoplePublic = [], misPerfiles = [], church, me, vistaComo, soloLectura } = store;
  const equipo = useEquipoEstacion(churchId);
  const perms = useMemo(() => permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid, soloLectura }, equipo.get(myUid)?.estado === 'aceptado')),
    [role, misPerfiles, equipo, myUid, church?.ownerUid, vistaComo, soloLectura]); // eslint-disable-line react-hooks/exhaustive-deps
  const { admin: isAdmin, marca, verPrivado, verAsistencia, asisAdmin, verNotas, editarPersonas } = perms;
  const verClasificacion = verPrivado || asisAdmin;
  const [familias, setFamilias] = useState(new Map());
  const [fichas, setFichas] = useState(new Map());
  const [notas, setNotas] = useState(new Map());
  const [asistencia, setAsistencia] = useState(new Map());
  const [cuentas, setCuentas] = useState(new Map());
  const [estadoPersonas, setEstadoPersonas] = useState(new Map());
  const [clasificacionPersonas, setClasificacionPersonas] = useState(new Map());
  const [estadosListos, setEstadosListos] = useState(false);
  // Claves de quienes están inactivos, para quien toma asistencia sin poder ver el estado. null = todavía no se sabe.
  const [inactivos, setInactivos] = useState(null);
  const [listaCreada, setListaCreada] = useState(false);
  const [listo, setListo] = useState({ familias: false, asistencia: false });
  const [listas, setListas] = useState([]);
  const [envios, setEnvios] = useState([]);
  const people = useMemo(() => peoplePublic.map((p) => {
    const { miembro, estado, motivoInactivo, fechaInactivo, tipo, ...publico } = p;
    const estadoPrivado = estadoPersonas.get(p.key) || { miembro, estado, motivoInactivo, fechaInactivo };
    const clasificacion = clasificacionPersonas.get(p.key) || { tipo };
    const visible = verPrivado && estadoPrivado.estado === 'inactivo' ? conOcultos(publico, fichas.get(p.key)) : publico;
    return { ...visible, ...(verPrivado ? estadoPrivado : inactivos?.has(p.key) ? { estado: 'inactivo' } : {}), ...(verClasificacion ? clasificacion : {}) };
  }), [peoplePublic, estadoPersonas, clasificacionPersonas, inactivos, verPrivado, verClasificacion, fichas]);
  const anotar = useCallback((accion, persona, detalle) => registrar(churchId, myUid, me?.name, accion, persona, detalle), [churchId, myUid, me?.name]);

  useEffect(() => {
    if (!churchId) return undefined;
    return onSnapshot(collection(db, 'churches', churchId, 'families'), (s) => {
      setFamilias(new Map(s.docs.map((d) => [d.id, { ...d.data(), id: d.id }])));
      setListo((l) => ({ ...l, familias: true }));
    }, () => setListo((l) => ({ ...l, familias: true })));
  }, [churchId]);
  // Fichas privadas: Administrador y Pastor ven todas; los demás, solo la suya.
  useEffect(() => {
    if (!churchId || !myUid) { setFichas(new Map()); return undefined; }
    if (!verPrivado) return onSnapshot(doc(db, 'churches', churchId, 'fichas', myUid), (s) => setFichas(new Map(s.exists() ? [[myUid, s.data()]] : [])), () => setFichas(new Map()));
    return onSnapshot(collection(db, 'churches', churchId, 'fichas'), (s) => setFichas(new Map(s.docs.map((d) => [d.id, d.data()]))), () => {});
  }, [churchId, verPrivado, myUid]);
  // Estado de membresía y actividad: solo Administrador y Pastor.
  useEffect(() => {
    setEstadosListos(false);
    if (!churchId || !verPrivado) { setEstadoPersonas(new Map()); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'estadoPersonas'), { includeMetadataChanges: true }, (s) => {
      setEstadoPersonas(new Map(s.docs.map((d) => [d.id, d.data()])));
      if (!s.metadata.fromCache) setEstadosListos(true);
    }, () => setEstadoPersonas(new Map()));
  }, [churchId, verPrivado]);
  useEffect(() => {
    setInactivos(null);
    if (!churchId || !(verPrivado || marca)) return undefined;
    return onSnapshot(doc(db, 'churches', churchId, 'listaAsistencia', 'inactivos'), (s) => {
      setListaCreada(s.exists());
      setInactivos(s.exists() || verPrivado ? new Set(s.data()?.claves || []) : null);
    }, () => setInactivos(null));
  }, [churchId, verPrivado, marca]);
  // Quien ve el estado mantiene al día esa lista (por ejemplo, al dejar inactiva a una persona).
  useEffect(() => {
    if (!churchId || !verPrivado || soloLectura || !estadosListos || !inactivos) return;
    const claves = clavesInactivas(estadoPersonas, peoplePublic);
    // Se guarda aunque esté vacía: así la Coordinadora sabe que no hay nadie inactivo.
    if (listaCreada && claves.length === inactivos.size && claves.every((k) => inactivos.has(k))) return;
    setDoc(doc(db, 'churches', churchId, 'listaAsistencia', 'inactivos'), { claves, at: Date.now() }).catch(() => {});
  }, [churchId, verPrivado, soloLectura, estadosListos, inactivos, listaCreada, estadoPersonas, peoplePublic]);
  // La ficha visible la leen todos: de quien está inactivo o falleció se guardan aparte (en la ficha privada) su
  // cumpleaños, aniversario y equipos, para que nadie vea un saludo que no corresponde. Al reactivarlo, vuelven.
  useEffect(() => {
    if (!churchId || !verPrivado || soloLectura || !estadosListos) return;
    const fuera = new Set(clavesInactivas(estadoPersonas, peoplePublic));
    const b = writeBatch(db); let n = 0;
    peoplePublic.forEach((p) => {
      if (n > 400) return;
      const c = cambioVisible(p, fichas.get(p.key), fuera.has(p.key));
      if (!c) return;
      const borrar = (campos) => Object.fromEntries(campos.map((x) => [x, deleteField()]));
      if (c.quitar.length || Object.keys(c.poner).length) { b.update(doc(db, 'churches', churchId, 'people', p.key), { ...c.poner, ...borrar(c.quitar) }); n++; }
      b.set(doc(db, 'churches', churchId, 'fichas', p.key), { ocultos: c.guardar || deleteField() }, { merge: true }); n++;
    });
    if (n) b.commit().catch(() => {});
  }, [churchId, verPrivado, soloLectura, estadosListos, estadoPersonas, peoplePublic, fichas]);
  // Asistencia habitual (incluida la categoría “Activo”): Admin, Pastor y Administrativo de asistencia.
  useEffect(() => {
    if (!churchId || !verClasificacion) { setClasificacionPersonas(new Map()); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'clasificacionPersonas'), (s) => setClasificacionPersonas(new Map(s.docs.map((d) => [d.id, d.data()]))), () => setClasificacionPersonas(new Map()));
  }, [churchId, verClasificacion]);
  // Notas pastorales y de salud (datos sensibles): solo Administrador y Pastor.
  useEffect(() => {
    if (!churchId || !verNotas) { setNotas(new Map()); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'notas'), (s) => setNotas(new Map(s.docs.map((d) => [d.id, d.data()]))), () => setNotas(new Map()));
  }, [churchId, verNotas]);
  // Con qué cuenta de Google entró cada uno: solo Administrador y Pastor.
  useEffect(() => {
    if (!churchId || !verPrivado) { setCuentas(new Map()); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'cuentas'), (s) => setCuentas(new Map(s.docs.map((d) => [d.id, d.data()]))), () => setCuentas(new Map()));
  }, [churchId, verPrivado]);
  // Una sola vez: las notas que todavía estén dentro de la ficha pasan a notas/ (aparte), y el cumpleaños
  // y aniversario (día y mes) quedan en la ficha visible, para avisarlos en la estación.
  useEffect(() => {
    if (!isAdmin || !fichas.size) return;
    const b = writeBatch(db); let n = 0;
    fichas.forEach((f, k) => {
      if (n > 400) return;
      if (verNotas && (f.notas != null || f.notasMedicas != null)) {
        const nota = { ...(notas.get(k) || {}) };
        if (f.notas) nota.notas = [nota.notas, f.notas].filter(Boolean).join('\n\n').slice(0, 5000);
        if (f.notasMedicas) nota.notasMedicas = [nota.notasMedicas, f.notasMedicas].filter(Boolean).join('\n\n').slice(0, 3000);
        if (nota.notas || nota.notasMedicas) b.set(doc(db, 'churches', churchId, 'notas', k), nota);
        b.update(doc(db, 'churches', churchId, 'fichas', k), { notas: deleteField(), notasMedicas: deleteField() }); n += 2;
      }
      const p = people.find((x) => x.key === k);
      if (!p) return;
      const cambio = {};
      if ((f.motivoInactivo || p.motivoInactivo) === 'Fallecido/a' && p.estado !== 'inactivo') {
        b.set(doc(db, 'churches', churchId, 'estadoPersonas', k), { estado: 'inactivo' }, { merge: true }); n++;
      }
      const seMuestra = estadosListos && p.estado !== 'inactivo'; // de los inactivos no se publica
      if (seMuestra && /^\d{4}-\d{2}-\d{2}$/.test(f.fechaNacimiento || '') && !p.birthday) cambio.birthday = f.fechaNacimiento.slice(5);
      if (seMuestra && /^\d{4}-\d{2}-\d{2}$/.test(f.aniversario || '') && p.aniversarioMD !== f.aniversario.slice(5)) cambio.aniversarioMD = f.aniversario.slice(5);
      if (Object.keys(cambio).length) { b.update(doc(db, 'churches', churchId, 'people', k), cambio); n++; }
    });
    if (n) b.commit().catch(() => {});
  }, [isAdmin, verNotas, fichas, notas, people, churchId, estadosListos]);
  // Listas de personas y correos enviados: Administrador y Pastor (los que ven los correos de las fichas).
  useEffect(() => {
    if (!churchId || !verPrivado) { setListas([]); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'listas'), (s) => setListas(s.docs.map((d) => ({ ...d.data(), id: d.id }))), () => setListas([]));
  }, [churchId, verPrivado]);
  useEffect(() => {
    if (!churchId || !verPrivado) { setEnvios([]); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'envios'), (s) => setEnvios(s.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => (b.at || 0) - (a.at || 0))), () => setEnvios([]));
  }, [churchId, verPrivado]);
  useEffect(() => {
    if (!churchId || !verAsistencia) { setAsistencia(new Map()); setListo((l) => ({ ...l, asistencia: true })); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'asistencia'), (s) => {
      setAsistencia(new Map(s.docs.map((d) => [d.id, d.data()])));
      setListo((l) => ({ ...l, asistencia: true }));
    }, () => setListo((l) => ({ ...l, asistencia: true })));
  }, [churchId, verAsistencia]);

  const ref = useCallback((...p) => doc(db, 'churches', churchId, ...p), [churchId]);

  const [sinTipo, setSinTipo] = useState(false); // las reglas publicadas todavía no aceptan el tipo
  const [sinInvitado, setSinInvitado] = useState(false); // las reglas publicadas todavía no aceptan con quién vino
  /** `invitadoPor`: key de quien trajo a la visita. Sin indicarlo se conserva el que ya tenía; '' lo quita. */
  const marcar = useCallback(async (event, key, presente, tipo, at, invitadoPor) => {
    const r = ref('asistencia', asistenciaId(event.id, key));
    if (!presente) return deleteDoc(r);
    const base = { eventId: event.id, personKey: key, date: event.date || '', at: at || Date.now(), por: myUid };
    const trajo = invitadoPor ?? (asistencia.get(asistenciaId(event.id, key))?.invitadoPor || '');
    if (trajo && trajo !== key) {
      try { return await setDoc(r, { ...base, ...(tipo ? { tipo } : {}), invitadoPor: trajo }); } catch (e) {
        if (e?.code !== 'permission-denied') throw e;
      }
      // Se guarda igual la asistencia, sin con quién vino; el aviso sale solo si esto otro sí se pudo guardar.
      await setDoc(r, { ...base, ...(tipo && !sinTipo ? { tipo } : {}) });
      setSinInvitado(true);
      return undefined;
    }
    if (!tipo || sinTipo) return setDoc(r, base);
    try { await setDoc(r, { ...base, tipo }); } catch (e) {
      if (e?.code !== 'permission-denied') throw e;
      await setDoc(r, base); setSinTipo(true);
    }
    return undefined;
  }, [ref, myUid, sinTipo, asistencia]);

  /** Borra toda la asistencia de un evento (servicio mal registrado): deja de contar en gráficos y reportes. */
  const borrarAsistenciaDe = useCallback(async (eventId) => {
    const ids = [...asistencia.entries()].filter(([, a]) => a.eventId === eventId).map(([id]) => id);
    for (let i = 0; i < ids.length; i += 400) {
      const b = writeBatch(db);
      ids.slice(i, i + 400).forEach((id) => b.delete(ref('asistencia', id)));
      await b.commit();
    }
    return ids.length;
  }, [asistencia, ref]);

  const registrarVisita = useCallback(async ({ nombre, apellido }, event, invitadoPor = '') => {
    const r = doc(collection(db, 'churches', churchId, 'people'));
    // Todo se anota de una vez y Firestore lo envía en este orden (las reglas piden que la ficha exista primero).
    // Esperar cada paso dejaba la visita a medias al quedarse sin señal.
    const pasos = [setDoc(r, {
      name: `${nombre} ${apellido}`.trim().slice(0, 60), nombre, apellido, uid: '', role: 'colaborador',
      creadoEn: Date.now(), creadoPor: myUid, primeraVisita: event?.date || '',
    }), setDoc(ref('estadoPersonas', r.id), { miembro: false, estado: 'activo' }), setDoc(ref('clasificacionPersonas', r.id), { tipo: 'Visita' })];
    if (event) pasos.push(marcar(event, r.id, true, 'visita', undefined, invitadoPor));
    await Promise.all(pasos);
    return r.id;
  }, [churchId, myUid, marcar, ref]);

  /**
   * Guarda una persona: la ficha visible (Administrador y Pastor), la privada (Administrador y Pastor) y las notas (Dueño y Pastor).
   * key null = persona nueva. `persona` null = no se toca la ficha visible.
   */
  const guardarPersona = useCallback(async (key, persona, ficha, cambios) => {
    const r = key ? ref('people', key) : doc(collection(db, 'churches', churchId, 'people'));
    const b = writeBatch(db);
    if (persona && editarPersonas) {
      // Fichas antiguas (antes de la migración) todavía traen estado y tipo en people/: se pasan a los
      // datos privados (si allí no están) y se quitan de la ficha visible al guardar. Si no, las reglas rechazan todo el guardado.
      const crudo = (key && peoplePublic.find((x) => x.key === key)) || {};
      const privados = { ...(clasificacionPersonas.get(r.id) || {}), ...(estadoPersonas.get(r.id) || {}) };
      const legado = CAMPOS_PRIVADOS.filter((x) => Object.prototype.hasOwnProperty.call(crudo, x));
      const conLegado = { ...persona };
      legado.forEach((x) => { if (conLegado[x] === undefined && privados[x] === undefined) conLegado[x] = crudo[x]; });
      const { miembro, estado, motivoInactivo, fechaInactivo, tipo, ...personaPublica } = conLegado;
      const quitar = Object.fromEntries(legado.map((x) => [x, deleteField()]));
      b.set(r, { ...personaPublica, ...quitar, name: (persona.name || nombreDe(persona)).slice(0, 60), ...(key ? {} : { uid: '', role: 'colaborador', creadoEn: Date.now() }) }, { merge: true });
      const estadoPrivado = {};
      if (miembro !== undefined) estadoPrivado.miembro = miembro === true;
      if (estado !== undefined) estadoPrivado.estado = estado === 'inactivo' ? 'inactivo' : 'activo';
      if (motivoInactivo !== undefined) estadoPrivado.motivoInactivo = String(motivoInactivo || '').slice(0, 60);
      if (fechaInactivo !== undefined) estadoPrivado.fechaInactivo = String(fechaInactivo || '').slice(0, 10);
      if (estadoPrivado.motivoInactivo === 'Fallecido/a') estadoPrivado.estado = 'inactivo';
      if (Object.keys(estadoPrivado).length) b.set(ref('estadoPersonas', r.id), estadoPrivado, { merge: true });
      if (tipo !== undefined && asisAdmin) b.set(ref('clasificacionPersonas', r.id), { tipo: String(tipo || '').slice(0, 20) }, { merge: true });
    }
    const anterior = fichas.get(r.id) || {};
    const { notas: n1, notasMedicas: n2, ...resto } = ficha;
    b.set(ref('fichas', r.id), {
      ...resto, actualizadoEn: Date.now(), actualizadoPor: myUid,
      cambios: [...(anterior.cambios || []), ...(cambios?.length ? [{ at: Date.now(), by: myUid, campos: cambios }] : [])].slice(-50),
    }, { merge: true });
    if (verNotas && (n1 !== undefined || n2 !== undefined)) b.set(ref('notas', r.id), { notas: String(n1 || '').slice(0, 5000), notasMedicas: String(n2 || '').slice(0, 3000) });
    await b.commit();
    const quien = persona ? nombreDe(persona) : nombreDe(people.find((p) => p.key === r.id));
    anotar(key ? 'Editó una ficha' : 'Agregó una persona', quien, (cambios || []).join(', '));
    return r.id;
  }, [ref, churchId, fichas, myUid, editarPersonas, asisAdmin, verNotas, people, peoplePublic, estadoPersonas, clasificacionPersonas, anotar]);

  const guardarLista = useCallback(async (id, datos) => {
    const r = id ? ref('listas', id) : doc(collection(db, 'churches', churchId, 'listas'));
    await setDoc(r, datos);
    anotar(id ? 'Editó una lista' : 'Creó una lista', datos.nombre, '');
    return r.id;
  }, [ref, churchId, anotar]);
  const borrarLista = useCallback(async (id) => { await deleteDoc(ref('listas', id)); }, [ref]);
  /** Deja constancia de un correo enviado a una lista (sin guardar las direcciones). */
  const registrarEnvio = useCallback(async (lista, asunto, n) => {
    await setDoc(doc(collection(db, 'churches', churchId, 'envios')), {
      listaId: lista.id || '', lista: String(lista.nombre || '').slice(0, 60), asunto: String(asunto || '').slice(0, 150), n, por: myUid, porNombre: String(me?.name || '').slice(0, 60), at: Date.now(),
    });
  }, [churchId, myUid, me?.name]);

  const crearFamilia = useCallback(async (name) => {
    const r = doc(collection(db, 'churches', churchId, 'families'));
    await setDoc(r, { name: name.slice(0, 60) });
    return r.id;
  }, [churchId]);

  /**
   * Quita a alguien de la iglesia y guarda su ficha y su historial (por si vuelve). Deja de tener acceso,
   * y salen su contacto del Directorio, su lugar en el equipo de asistencia y lo que tenía por delante.
   */
  const quitarAcceso = useCallback(async (key) => {
    const hoy = new Date().toISOString().slice(0, 10);
    const futuras = async (col, campo) => (await getDocs(query(collection(db, 'churches', churchId, col), where(campo, '==', key)))).docs.filter((d) => (d.data().date || '') >= hoy);
    const b = writeBatch(db);
    [...await futuras('participations', 'personKey'), ...await futuras('turnosEstacion', 'uid')].forEach((d) => b.delete(d.ref));
    ['directorio', 'equipoEstacion', 'members'].forEach((c) => b.delete(ref(c, key)));
    await b.commit();
    anotar('Quitó a alguien de la iglesia', nombreDe(people.find((p) => p.key === key)));
  }, [ref, churchId, anotar, people]);

  /**
   * Quienes ya no son parte pero dejaron datos aquí. Se pregunta directo a Firebase (nunca a la copia del equipo):
   * con una lista de miembros incompleta se ofrecería borrar a alguien que sigue.
   */
  const buscarSalieron = useCallback(async () => {
    const cols = ['people', 'members', ...DONDE_QUEDAN.map(([c]) => c)];
    const snaps = await Promise.all(cols.map((c) => getDocsFromServer(collection(db, 'churches', churchId, c))));
    return quienesSalieron(Object.fromEntries(cols.map((c, i) => [c, new Map(snaps[i].docs.map((d) => [d.id, d.data()]))])));
  }, [churchId]);

  /** Borra a una persona con todo lo suyo. `salio`: ya no es miembro, y se comprueba antes de borrar. */
  const eliminarPersona = useCallback(async (key, { salio = false, nombre = '' } = {}) => {
    const persona = people.find((p) => p.key === key);
    const raiz = ['churches', churchId];
    const memberRef = ref('members', key);
    if (salio && (await getDocFromServer(memberRef)).exists()) throw new Error('esta persona volvió a unirse a la iglesia');
    const conCuenta = salio || Boolean(persona?.uid);
    const [member, asistencias, participaciones, turnos, oraciones] = await Promise.all([
      conCuenta ? getDoc(memberRef) : Promise.resolve(null),
      getDocs(query(collection(db, ...raiz, 'asistencia'), where('personKey', '==', key))),
      getDocs(query(collection(db, ...raiz, 'participations'), where('personKey', '==', key))),
      conCuenta ? getDocs(query(collection(db, ...raiz, 'turnosEstacion'), where('uid', '==', key))) : Promise.resolve({ docs: [] }),
      conCuenta ? getDocs(query(collection(db, ...raiz, 'oracion'), where('autorUid', '==', key))) : Promise.resolve({ docs: [] }),
    ]);
    const dependencias = [
      ...asistencias.docs.map((d) => d.ref),
      ...participaciones.docs.map((d) => d.ref),
      ...turnos.docs.map((d) => d.ref),
      ...oraciones.docs.map((d) => d.ref),
    ];
    // Mantén la membresía hasta que se borren los registros dependientes: las reglas
    // validan cada operación contra el permiso actual del Administrador.
    while (dependencias.length > 400) {
      const lote = writeBatch(db);
      dependencias.splice(0, 400).forEach((r) => lote.delete(r));
      await lote.commit();
    }
    const lote = writeBatch(db);
    dependencias.forEach((r) => lote.delete(r));
    lote.delete(ref('fichas', key));
    lote.delete(ref('notas', key));
    lote.delete(ref('people', key));
    lote.delete(ref('estadoPersonas', key));
    lote.delete(ref('clasificacionPersonas', key));
    if (conCuenta) {
      if (member?.exists()) lote.delete(memberRef);
      lote.delete(ref('cuentas', key));
      lote.delete(ref('equipoEstacion', key));
      lote.delete(ref('directorio', key));
    }
    await lote.commit();
    anotar('Eliminó una persona', nombreDe(persona) || nombre);
  }, [ref, anotar, people, churchId]);

  /**
   * Une a personas repetidas en una sola (solo Administrador), sacando lo mejor de cada una:
   * lo que le falta a una se completa con la otra y, donde las dos tienen un dato distinto, se usa
   * `elecciones[campo]` o, si no se eligió, el más completo. Queda la que entró con Google.
   * `otras`: una key o una lista. Devuelve la key de quien queda.
   */
  const unirPersonas = useCallback(async (keyQueda, otras, elecciones = {}) => {
    const ahora = Date.now();
    let queda = people.find((p) => p.key === keyQueda);
    const fichaDe = (k) => fichas.get(k) || {};
    let ficha = fichaDe(queda.key);
    let nota = { ...(notas.get(queda.key) || {}) };
    const unidas = [];
    for (const k of [].concat(otras)) {
      const orden = ordenarUnion(queda, people.find((p) => p.key === k));
      if (!orden) throw new Error('Dos de ellas tienen su propia cuenta; no se pueden unir.');
      const [q, o] = orden;
      const fq = q.key === queda.key ? ficha : fichaDe(q.key); const fo = o.key === queda.key ? ficha : fichaDe(o.key);
      const { cambios: c1 = [], ...restoQ } = fq; const { cambios: c2 = [], ...restoO } = fo;
      ficha = { ...fusionarDatos(restoO, restoQ), cambios: [...c1, ...c2, { at: ahora, by: myUid, campos: [`unida con ${nombreDe(o)}`] }].sort((x, y) => x.at - y.at).slice(-50) };
      const distintos = compararPerfiles(q, o, restoQ, restoO).filter((x) => x.estado === 'distinto');
      const no = notas.get(o.key) || {};
      nota = { notas: [nota.notas, no.notas].filter(Boolean).join('\n\n').slice(0, 5000), notasMedicas: [nota.notasMedicas, no.notasMedicas].filter(Boolean).join('\n\n').slice(0, 3000) };
      queda = { ...personaUnida(q, o), key: q.key };
      distintos.forEach((x) => {
        const v = Object.prototype.hasOwnProperty.call(elecciones, x.campo) ? elecciones[x.campo] : x.elegido;
        if (x.donde === 'ficha') ficha[x.campo] = v; else queda[x.campo] = v;
      });
      unidas.push(o.key);
    }
    const { key: kq, miembro, estado, motivoInactivo, fechaInactivo, tipo, ...persona } = queda;
    const b = writeBatch(db);
    b.set(ref('people', kq), persona);
    const estadoPrivado = {};
    if (miembro !== undefined) estadoPrivado.miembro = miembro === true;
    if (estado !== undefined) estadoPrivado.estado = estado === 'inactivo' ? 'inactivo' : 'activo';
    if (motivoInactivo !== undefined) estadoPrivado.motivoInactivo = String(motivoInactivo || '').slice(0, 60);
    if (fechaInactivo !== undefined) estadoPrivado.fechaInactivo = String(fechaInactivo || '').slice(0, 10);
    if (estadoPrivado.motivoInactivo === 'Fallecido/a') estadoPrivado.estado = 'inactivo';
    if (Object.keys(estadoPrivado).length) b.set(ref('estadoPersonas', kq), estadoPrivado, { merge: true });
    if (tipo !== undefined) b.set(ref('clasificacionPersonas', kq), { tipo: String(tipo || '').slice(0, 20) }, { merge: true });
    b.set(ref('fichas', kq), { ...ficha, actualizadoEn: ahora, actualizadoPor: myUid });
    if (nota.notas || nota.notasMedicas) b.set(ref('notas', kq), nota);
    await b.commit();
    // Asistencia y participaciones pasan a quien queda (una por una: las reglas revisan cada evento).
    const mover = [];
    const ya = new Set([...asistencia.values()].filter((a) => a.personKey === kq).map((a) => a.eventId));
    asistencia.forEach((a, id) => {
      if (!unidas.includes(a.personKey)) {
        // Las visitas que trajo una ficha repetida quedan a nombre de quien queda.
        if (a.invitadoPor && unidas.includes(a.invitadoPor)) {
          const { invitadoPor, ...resto } = a;
          mover.push(setDoc(ref('asistencia', id), { ...resto, por: myUid, ...(a.personKey === kq ? {} : { invitadoPor: kq }) }));
        }
        return;
      }
      if (!ya.has(a.eventId)) {
        ya.add(a.eventId);
        const { invitadoPor, ...resto } = a;
        const trajo = unidas.includes(invitadoPor) ? kq : invitadoPor;
        mover.push(setDoc(ref('asistencia', asistenciaId(a.eventId, kq)), { ...resto, personKey: kq, por: myUid, ...(trajo && trajo !== kq ? { invitadoPor: trajo } : {}) }));
      }
      mover.push(deleteDoc(ref('asistencia', id)));
    });
    for (const k of unidas) {
      const parts = await getDocs(query(collection(db, 'churches', churchId, 'participations'), where('personKey', '==', k))).catch(() => null);
      parts?.docs.forEach((d) => {
        const x = d.data();
        mover.push(setDoc(ref('participations', `${x.eventId}__${kq}`), { ...x, personKey: kq, name: persona.name || nombreDe(persona) }, { merge: true }).then(() => deleteDoc(d.ref)));
      });
    }
    await Promise.all(mover);
    const b2 = writeBatch(db);
    // Sin acceso a las notas (Administrador que no es Dueño ni Pastor) no se borran: así no se pierden.
    unidas.forEach((k) => { b2.delete(ref('fichas', k)); if (verNotas) b2.delete(ref('notas', k)); b2.delete(ref('people', k)); b2.delete(ref('estadoPersonas', k)); b2.delete(ref('clasificacionPersonas', k)); });
    await b2.commit();
    anotar('Unió perfiles', nombreDe(persona), `${unidas.length + 1} fichas en una`);
    return kq;
  }, [people, fichas, notas, asistencia, ref, myUid, churchId, anotar, verNotas]);

  /** Aplica una sugerencia del Inicio (tipo de asistencia o rango de edad). Administrador o Administrativo de asistencia. */
  const aplicarCambio = useCallback(async (p, cambio) => {
    const { miembro, estado, motivoInactivo, fechaInactivo, tipo, ...publico } = cambio;
    const pasos = []; // a la vez, para que sin señal no quede guardado solo el primero
    if (Object.keys(publico).length) pasos.push(setDoc(ref('people', p.key), publico, { merge: true }));
    const privado = {};
    if (miembro !== undefined) privado.miembro = miembro === true;
    if (estado !== undefined) privado.estado = estado === 'inactivo' ? 'inactivo' : 'activo';
    if (motivoInactivo !== undefined) privado.motivoInactivo = String(motivoInactivo || '').slice(0, 60);
    if (fechaInactivo !== undefined) privado.fechaInactivo = String(fechaInactivo || '').slice(0, 10);
    if (privado.motivoInactivo === 'Fallecido/a') privado.estado = 'inactivo';
    if (Object.keys(privado).length) pasos.push(setDoc(ref('estadoPersonas', p.key), privado, { merge: true }));
    if (tipo !== undefined) pasos.push(setDoc(ref('clasificacionPersonas', p.key), { tipo: String(tipo || '').slice(0, 20) }, { merge: true }));
    await Promise.all(pasos);
    anotar('Aplicó una sugerencia', nombreDe(p), Object.entries(cambio).map(([k, v]) => `${k}: ${v}`).join(', '));
  }, [ref, anotar]);

  /** Cambia el perfil principal y los perfiles extra de alguien con cuenta. */
  const cambiarPerfiles = useCallback(async (uid, nuevoRol, perfiles) => {
    const b = writeBatch(db);
    b.update(ref('members', uid), { role: nuevoRol, perfiles });
    if (uid !== myUid) b.update(ref('people', uid), { role: nuevoRol });
    await b.commit();
    anotar('Cambió perfiles', nombreDe(people.find((p) => p.key === uid)), [nuevoRol, ...perfiles].join(', '));
  }, [ref, myUid, anotar, people]);

  const value = useMemo(() => ({
    ...store, ...perms, isAdmin, marca, verClasificacion, familias, fichas, notas, asistencia, cuentas, estadoPersonas, clasificacionPersonas, inactivos, listo, people, sinTipo, sinInvitado, equipo, anotar, borrarAsistenciaDe,
    marcar, registrarVisita, guardarPersona, crearFamilia, listas, envios, guardarLista, borrarLista, registrarEnvio, eliminarPersona, quitarAcceso, buscarSalieron, unirPersonas, cambiarPerfiles, aplicarCambio,
  }), [store, perms, isAdmin, marca, verClasificacion, familias, fichas, notas, asistencia, cuentas, estadoPersonas, clasificacionPersonas, inactivos, listo, people, sinTipo, sinInvitado, equipo, anotar, borrarAsistenciaDe, marcar, registrarVisita, guardarPersona, crearFamilia, listas, envios, guardarLista, borrarLista, registrarEnvio, eliminarPersona, quitarAcceso, buscarSalieron, unirPersonas, cambiarPerfiles, aplicarCambio]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCongrega = () => useContext(Ctx);
