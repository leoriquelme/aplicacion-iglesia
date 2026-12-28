import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  addDoc, arrayRemove, collection, deleteDoc, getCountFromServer, increment, limit, orderBy, serverTimestamp, deleteField, doc, getDoc, getDocFromServer, getDocs, onSnapshot, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { grupoDe, participationId } from './participacion.js';
import { cancionesEjemplo } from '../data/ejemplos.js';
import { PRUEBA_ID, datosPrueba } from '../data/prueba.js';
import { auth, db } from './firebase.js';
import { DataContext, ROLES } from './store.jsx';
import { normalize } from './chordpro.js';
import { DECLARACION, compartidaAtrasada } from './comunidad.js';
import { keyOf } from './claves.js';
import { SUBCOLECCIONES } from './colecciones.js';
import { datosEnVivo } from './envivo.js';
import { cumpleDeNacimiento } from './cumpleanos.js';
import { yaEmpezo } from './limitesEventos.js';
import { todayISO } from './dates.js';
import { vistaPorId } from '../congrega/permisos.js';
import { estadoPlan, planDe } from './planes.js';
import { servicioDe, servicioPorMover } from './servicio.js';
import { leerConfigPlanes } from './ventas.js';

// Cada persona entra con su cuenta (Google o correo y contraseña). Sin iglesia ve los himnos,
// la biblioteca compartida y sus canciones personales. Puede crear una iglesia o unirse con un código.

const SESSION_KEY = 'cancionero-iglesia-abierta';
// Si la persona cerró su iglesia a mano, no se vuelve a abrir sola en este equipo.
const CERRADA_KEY = 'cancionero-iglesia-cerrada';
export const iglesiaCerradaAMano = () => { try { return localStorage.getItem(CERRADA_KEY) === '1'; } catch { return false; } };
export const marcarIglesiaCerrada = (si) => {
  try { if (si) localStorage.setItem(CERRADA_KEY, '1'); else localStorage.removeItem(CERRADA_KEY); } catch { /* sin espacio */ }
};

export { keyOf };

const AuthContext = createContext(null);

function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

/**
 * Cuenta y perfil. user: undefined (cargando) | null (sin cuenta) | usuario de Firebase.
 * profile: users/{uid} { name, email, churches: { id: { name } } }.
 * session: la iglesia abierta { churchId, churchName } o null (vista personal).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState(undefined);
  const [session, setSessionState] = useState(readSession);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    // Las sesiones antiguas (ingreso con iglesia + nombre, sin cuenta) ya no sirven: hay que entrar con Google o correo.
    const conCuenta = u?.providerData?.some((p) => p.providerId === 'google.com' || p.providerId === 'password');
    if (u && (u.isAnonymous || !conCuenta)) { signOut(auth); return; }
    setUser(u || null);
  }), []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) { setProfile(user === null ? null : undefined); return undefined; }
    return onSnapshot(doc(db, 'users', uid), (s) => setProfile(s.exists() ? s.data() : {}), () => setProfile({}));
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSession = useCallback((s) => {
    setSessionState(s);
    if (s) marcarIglesiaCerrada(false);
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  }, []);

  const value = useMemo(() => ({ user, profile, session, setSession }), [user, profile, session, setSession]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

const personRef = (churchId, key) => doc(db, 'churches', churchId, 'people', key);
const memberRef = (churchId, uid) => doc(db, 'churches', churchId, 'members', uid);
const userRef = (uid) => doc(db, 'users', uid);

/** Código de acceso: solo letras y números, en mayúsculas. */
export const cleanCode = (c = '') => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
/** Código al azar de 6 letras (sin I, O ni L para no confundirlas con números). */
export function randomCode(n = 6) {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const arr = new Uint32Array(n);
  crypto.getRandomValues(arr);
  return [...arr].map((x) => abc[x % abc.length]).join('');
}

/** Guarda muchos cambios de a 400 (el máximo de Firebase por envío es 500). */
async function commitAll(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    ops.slice(i, i + 400).forEach((op) => op(b));
    await b.commit();
  }
}

/** Guardar mi nombre (y correo) en mi perfil. */
export async function guardarPerfil(name) {
  const u = auth.currentUser;
  await setDoc(userRef(u.uid), { name: name.trim().slice(0, 60), email: u.email || '' }, { merge: true });
}

/** Cambiar mi nombre en mi cuenta y en mi ficha de todas mis iglesias. */
export async function cambiarMiNombre(nombre) {
  const name = nombre.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!name) return;
  const uid = auth.currentUser.uid;
  await setDoc(userRef(uid), { name }, { merge: true });
  const mias = Object.keys((await getDoc(userRef(uid))).data()?.churches || {});
  await Promise.all(mias.map((c) => updateDoc(personRef(c, uid), { name }).catch(() => {})));
}

/** Anotar en mi perfil una iglesia a la que pertenezco (para mostrarla en "Mis iglesias"). */
async function anotarIglesia(churchId, churchName) {
  await setDoc(userRef(auth.currentUser.uid), { churches: { [churchId]: { name: churchName } } }, { merge: true });
}
/**
 * Mi foto de perfil (texto data:image/jpeg… o null para quitarla). Se guarda en mi cuenta
 * y en mi ficha de cada iglesia donde estoy, para que todos la vean.
 */
export async function guardarMiFoto(photo) {
  const uid = auth.currentUser.uid;
  const valor = photo || deleteField();
  await setDoc(userRef(uid), { photo: valor }, { merge: true });
  const mias = Object.keys((await getDoc(userRef(uid))).data()?.churches || {});
  await Promise.all(mias.map((c) => updateDoc(personRef(c, uid), { photo: valor }).catch(() => {})));
}

/**
 * Mi fecha de nacimiento ("AAAA-MM-DD" o null para quitarla). Aquí se guarda en mi cuenta, y en la ficha
 * visible de cada iglesia solo el día y el mes ("MM-DD"). En la ficha privada la guarda MiPerfil (guardarMisDatos).
 */
export async function guardarMiNacimiento(fecha) {
  const uid = auth.currentUser.uid;
  const cumple = fecha ? cumpleDeNacimiento(fecha) : '';
  if (fecha && !cumple) throw new Error('Fecha no válida');
  await setDoc(userRef(uid), { birthDate: fecha || deleteField() }, { merge: true });
  const mias = Object.keys((await getDoc(userRef(uid))).data()?.churches || {});
  await Promise.all(mias.map((c) => updateDoc(personRef(c, uid), { birthday: cumple || deleteField() }).catch(() => {})));
}

/** Quitar una iglesia de "Mis iglesias". */
export async function olvidarIglesia(churchId) {
  await updateDoc(userRef(auth.currentUser.uid), { [`churches.${churchId}`]: deleteField() }).catch(() => {});
}

/** Unirme a una iglesia (o abrirla, si ya soy miembro). Devuelve { churchId, churchName }. */
async function entrarComoMiembro(churchId, { code = '', role = 'colaborador', name }) {
  const uid = auth.currentUser.uid;
  const now = Date.now();
  const ya = await getDoc(memberRef(churchId, uid)).catch(() => null);
  if (!ya?.exists()) {
    const b = writeBatch(db);
    b.set(memberRef(churchId, uid), { key: uid, name, role, ...(code ? { code } : {}), joinedAt: now });
    // Sin merge: si volvió a unirse, su ficha antigua (con foto, equipos…) se reemplaza entera.
    // La foto se vuelve a poner justo abajo, desde su cuenta.
    b.set(personRef(churchId, uid), { name, uid, role, firstSeen: now, lastSeen: now });
    await b.commit();
  }
  const c = (await getDoc(doc(db, 'churches', churchId))).data();
  await anotarIglesia(churchId, c.name);
  const mio = (await getDoc(userRef(uid)).catch(() => null))?.data() || {};
  const miCumple = cumpleDeNacimiento(mio.birthDate);
  // Con qué cuenta de Google entró (la ven el Administrador y el Pastor en su ficha).
  const u = auth.currentUser;
  await setDoc(doc(db, 'churches', churchId, 'cuentas', uid), { email: (u.email || '').slice(0, 120), nombre: (u.displayName || '').slice(0, 80), at: now }).catch(() => {});
  await updateDoc(personRef(churchId, uid), { lastSeen: now, ...(mio.photo ? { photo: mio.photo } : {}), ...(miCumple ? { birthday: miCumple } : {}) }).catch(() => {});
  return { churchId, churchName: c.name };
}

/** Máximo de iglesias por persona (creadas + unidas). */
export const MAX_IGLESIAS = 3;
const LLENO = `Ya perteneces a ${MAX_IGLESIAS} iglesias, que es el máximo. Para unirte o crear otra, primero deja una (entra a ella y, en Opciones de la iglesia, toca “Dejar la iglesia”).`;
const codeRef = (code) => doc(db, 'codes', code);

/** Unirse solo con el código de acceso. Siempre entra como Colaborador. */
export async function unirseAIglesia({ code, name, cuantas = 0 }) {
  const clean = cleanCode(code);
  if (clean.length < 4) throw new Error('Escribe el código de acceso (pídeselo al Administrador de tu iglesia).');
  let churchId;
  try {
    const snap = await getDoc(codeRef(clean));
    churchId = snap.data()?.churchId;
  } catch (e) {
    if (e.code === 'unavailable') throw new Error('No hay conexión a internet.');
  }
  if (!churchId) throw new Error('No encontramos una iglesia con ese código. Revísalo con el Administrador de tu iglesia.');
  const ya = await getDoc(memberRef(churchId, auth.currentUser.uid)).catch(() => null);
  if (!ya?.exists() && cuantas >= MAX_IGLESIAS) throw new Error(LLENO);
  try {
    return await entrarComoMiembro(churchId, { code: clean, name });
  } catch {
    throw new Error('Ese código ya no sirve o la iglesia está bloqueada. Pide el código nuevo al Administrador de tu iglesia.');
  }
}

/** Un código al azar que ninguna otra iglesia esté usando. */
async function codigoLibre() {
  for (let i = 0; i < 5; i++) {
    const c = randomCode();
    const snap = await getDoc(codeRef(c)).catch(() => null);
    if (!snap?.exists()) return c;
  }
  return randomCode(8);
}

/** Abrir una de mis iglesias. */
export async function abrirIglesia(churchId, name) {
  try {
    return await entrarComoMiembro(churchId, { name });
  } catch {
    throw new Error('No se pudo entrar a esa iglesia: puede que te hayan quitado de ella, que ya no exista o que esté bloqueada.');
  }
}

/**
 * Crear una iglesia nueva. Quien la crea es su Administrador.
 * No puede haber dos iglesias con el mismo nombre: el id es el nombre sin mayúsculas, tildes ni espacios
 * de más, y Firebase no deja crear un documento que ya existe (aunque dos lo intenten a la vez).
 */
export async function crearIglesia({ church, city = '', name, cuantas = 0 }) {
  if (cuantas >= MAX_IGLESIAS) throw new Error(LLENO);
  const user = auth.currentUser;
  const churchId = keyOf(church);
  if (churchId.length < 3) throw new Error('El nombre de la iglesia debe tener al menos 3 letras.');
  if (church.trim().length > 60) throw new Error('El nombre de la iglesia es muy largo (máximo 60 letras).');
  const ownersRef = doc(db, 'owners', user.uid);
  const prev = await getDoc(ownersRef).catch(() => null);
  const mine = prev?.data()?.churches || [];
  if (mine.length >= 3) throw new Error('Con una cuenta se pueden crear hasta 3 iglesias.');
  const churchName = church.trim().replace(/\s+/g, ' ').toUpperCase();
  const now = Date.now();
  const code = await codigoLibre();
  const { activo: conPlanes } = await leerConfigPlanes();
  const b = writeBatch(db);
  b.set(codeRef(code), { churchId });
  b.set(doc(db, 'churches', churchId), {
    name: churchName, ...(city.trim() ? { city: city.trim().slice(0, 60) } : {}),
    ownerName: name, ownerUid: user.uid, ownerEmail: user.email || '',
    accessCode: code, status: 'activa', createdAt: serverTimestamp(), ...(conPlanes ? { plan: 'prueba' } : {}),
  });
  b.set(ownersRef, { churches: [...mine, churchId] });
  b.set(memberRef(churchId, user.uid), { key: user.uid, name, role: 'admin', joinedAt: now });
  b.set(personRef(churchId, user.uid), { name, uid: user.uid, role: 'admin', firstSeen: now, lastSeen: now });
  try {
    await b.commit();
  } catch (e) {
    if (e.code === 'unavailable') throw new Error('No hay conexión a internet.');
    throw new Error(`Ya existe una iglesia llamada "${churchName}" (o con un nombre igual sin contar tildes ni mayúsculas). Prueba con otro nombre, por ejemplo agregando tu ciudad o comuna.`);
  }
  await anotarIglesia(churchId, churchName);
  return { churchId, churchName };
}

/**
 * ¿Se tomó asistencia en este evento? El Director musical no puede leer la asistencia (y sin señal no se puede contar):
 * en ese caso, si el evento ya empezó se da por hecho que sí. Uno que viene nunca la tiene.
 */
async function tieneAsistencia(churchId, ev) {
  if (!ev.date || ev.date > todayISO()) return false;
  try {
    const cuenta = getCountFromServer(query(collection(db, 'churches', churchId, 'asistencia'), where('eventId', '==', ev.id)));
    const n = await Promise.race([cuenta, new Promise((_, no) => { setTimeout(() => no(new Error('sin respuesta')), 2500); })]);
    return n.data().count > 0;
  } catch { return yaEmpezo(ev); }
}

/** Salir de una iglesia (deja de ser miembro). */
export async function salirDeIglesia(churchId) {
  const uid = auth.currentUser.uid;
  // Antes de salir (después ya no se puede): quitarme de los eventos que vienen.
  const hoy = new Date().toISOString().slice(0, 10);
  const mias = await getDocs(query(collection(db, 'churches', churchId, 'participations'), where('personKey', '==', uid))).catch(() => null);
  await Promise.all((mias?.docs || []).filter((d) => (d.data().date || '') >= hoy).map((d) => deleteDoc(d.ref).catch(() => {})));
  // También mi contacto en el Directorio y mi lugar en el equipo de asistencia. Mi ficha la guarda la iglesia: la borra el Administrador.
  const turnos = await getDocs(query(collection(db, 'churches', churchId, 'turnosEstacion'), where('uid', '==', uid))).catch(() => null);
  await Promise.all([
    ...(turnos?.docs || []).filter((d) => (d.data().date || '') >= hoy).map((d) => d.ref),
    ...['directorio', 'equipoEstacion'].map((c) => doc(db, 'churches', churchId, c, uid)),
  ].map((r) => deleteDoc(r).catch(() => {})));
  await deleteDoc(memberRef(churchId, uid));
  await olvidarIglesia(churchId);
}

// ---------- Super Admin ----------

/** Super Admin: deja en 0 el contador de oraciones por el proyecto. */
export async function reiniciarOraciones() {
  await setDoc(doc(db, 'stats', 'oracion'), { count: 0 });
}

/**
 * Revisa si la cuenta es Super Admin preguntándole directo a Firebase (no a la copia guardada en el equipo).
 * Devuelve { es: true|false } o { es: false, error: 'texto' } si no se pudo revisar.
 */
export async function soySuperAdmin() {
  const uid = auth.currentUser?.uid;
  if (!uid) return { es: false, error: 'No hay una cuenta conectada.' };
  const ref = doc(db, 'superadmins', uid);
  try {
    return { es: (await getDocFromServer(ref)).exists() };
  } catch (e) {
    if (e?.code === 'permission-denied') {
      return { es: false, error: 'Firebase no dejó revisar (permiso denegado). Revisa que las reglas estén publicadas.' };
    }
    // Sin internet: usar la copia del equipo si la hay.
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) return { es: true };
    } catch { /* nada */ }
    return { es: false, error: `No se pudo revisar: ${e?.message || e}` };
  }
}

/** Todas las iglesias (solo Super Admin). */
export async function todasLasIglesias() {
  const snap = await getDocs(collection(db, 'churches'));
  return snap.docs.map((d) => {
    const { adminPin, adminPassword, adminKey, accessCode, ...rest } = d.data(); // eslint-disable-line no-unused-vars
    return { ...rest, id: d.id, planInfo: planDe(rest), createdAt: rest.createdAt?.toMillis?.() || null, conCodigo: Boolean(accessCode), codigo: accessCode || '' };
  });
}

/** Cuántos miembros, canciones, eventos… tiene una iglesia, y cuándo entró alguien por última vez. */
export async function actividadIglesia(churchId) {
  const base = doc(db, 'churches', churchId);
  const contar = (n) => getCountFromServer(collection(base, n)).then((r) => r.data().count).catch(() => null);
  const [miembros, canciones, eventos, inscripciones, ultimo, ultimaCancion] = await Promise.all([
    contar('people'), contar('songs'), contar('events'), contar('participations'),
    getDocs(query(collection(base, 'people'), orderBy('lastSeen', 'desc'), limit(1))).catch(() => null),
    getDocs(query(collection(base, 'songs'), orderBy('updatedAt', 'desc'), limit(1))).catch(() => null),
  ]);
  const ultimaVez = Math.max(ultimo?.docs[0]?.data().lastSeen || 0, ultimaCancion?.docs[0]?.data().updatedAt || 0) || null;
  return { miembros, canciones, eventos, inscripciones, ultimaVez };
}

/** Super Admin: retirar de la comunidad una canción con problemas. Las copias que cada iglesia ya hizo no se tocan. */
export const retirarDeComunidad = (id) => deleteDoc(doc(db, 'library', id));

/** Totales que no son de una iglesia (biblioteca compartida). */
export async function actividadGeneral() {
  const compartidas = await getCountFromServer(collection(db, 'library')).then((r) => r.data().count).catch(() => null);
  return { compartidas };
}

// ---------- Sugerencias de mejoras (le llegan solo al Super Admin) ----------

/** Cualquier persona con cuenta envía una sugerencia sobre la app. Devuelve una promesa. */
export async function enviarSugerencia({ text, name = '', churchId = '', churchName = '' }) {
  const u = auth.currentUser;
  if (!u) throw new Error('Sin sesión');
  await addDoc(collection(db, 'feedback'), {
    text: text.trim().slice(0, 1000), uid: u.uid, email: (u.email || '').slice(0, 120),
    name: (name || u.displayName || '').slice(0, 60), churchId: churchId.slice(0, 100), churchName: churchName.slice(0, 80), at: Date.now(),
  });
}

/** Super Admin: todas las sugerencias, las más nuevas primero. */
export async function todasLasSugerencias() {
  const snap = await getDocs(collection(db, 'feedback'));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => (b.at || 0) - (a.at || 0));
}

/** Super Admin: marcar como resuelta (se borra). */
export async function resolverSugerencia(id) {
  await deleteDoc(doc(db, 'feedback', id));
}

export async function cambiarEstadoIglesia(churchId, status) {
  await updateDoc(doc(db, 'churches', churchId), { status });
}

/**
 * Borra una iglesia con todo lo que tiene (solo Super Admin). No se puede deshacer.
 * Primero queda en estado 'eliminando': nadie más entra, y solo así las reglas dejan leer lo de adentro para borrarlo.
 * Si se corta a la mitad, se puede volver a tocar Eliminar y sigue.
 */
export async function eliminarIglesia(iglesia) {
  const base = doc(db, 'churches', iglesia.id);
  if (iglesia.status !== 'eliminando') {
    // Con las reglas antiguas este estado no existe, pero ahí el Super Admin todavía puede leer y borrar.
    await updateDoc(base, { status: 'eliminando' }).catch((e) => { if (e.code !== 'permission-denied') throw e; });
  }
  for (const n of SUBCOLECCIONES) {
    const snap = await getDocs(collection(base, n));
    await commitAll(snap.docs.map((d) => (b) => b.delete(d.ref)));
  }
  const lib = await getDocs(query(collection(db, 'library'), where('churchId', '==', iglesia.id)));
  await commitAll(lib.docs.map((d) => (b) => b.delete(d.ref)));
  await deleteDoc(doc(db, 'musicaPublica', iglesia.id)).catch(() => {});
  await deleteDoc(base);
  if (iglesia.codigo) await deleteDoc(doc(db, 'codes', iglesia.codigo)).catch(() => {});
  if (iglesia.ownerUid) {
    await updateDoc(doc(db, 'owners', iglesia.ownerUid), { churches: arrayRemove(iglesia.id) }).catch(() => {});
  }
}

// ---------- Datos de una iglesia ----------

function desdeISO(meses) {
  const d = new Date();
  d.setMonth(d.getMonth() - meses);
  return d.toISOString().slice(0, 10);
}

const sinId = ({ id, ...rest }) => rest; // eslint-disable-line no-unused-vars

export function CloudStoreProvider({ churchId, churchName, children }) {
  const { user } = useAuth();
  const [mySession, setMySession] = useState(undefined);
  const [songs, setSongs] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventsReady, setEventsReady] = useState(false);
  const [peopleDocs, setPeople] = useState([]);
  const [members, setMembers] = useState([]);
  const [participations, setParticipations] = useState([]);
  const [myShares, setMyShares] = useState([]);
  const compartidas = useRef([]); // lo último de myShares y updateShare, para usarlos en saveSong
  const compartirRef = useRef(null);
  const [favorites, setFavorites] = useState([]);
  const [myNotes, setMyNotesState] = useState({});
  const [error, setError] = useState('');
  // Ya no puedo ver la iglesia: me sacaron, la borraron o la bloquearon.
  const [expired, setExpired] = useState(false);

  // Mi miembro en esta iglesia (perfil que vale): members/{uid}.
  useEffect(() => {
    const unsub = onSnapshot(memberRef(churchId, user.uid), (s) => setMySession(s.exists() ? s.data() : null), () => setMySession(null));
    return unsub;
  }, [churchId, user.uid]);

  useEffect(() => {
    if (!mySession) return undefined;
    const base = doc(db, 'churches', churchId);
    const fail = (e) => (e.code === 'permission-denied' ? setExpired(true) : setError(e.message));
    const subs = [
      onSnapshot(collection(base, 'songs'), (s) => setSongs(s.docs.map((d) => ({ ...d.data(), id: d.id }))), fail),
      onSnapshot(collection(base, 'events'), { includeMetadataChanges: true }, (s) => {
        setEvents(s.docs.map((d) => ({ items: [], ...d.data(), id: d.id })));
        if (!s.metadata.fromCache) setEventsReady(true);
      }, fail),
      onSnapshot(collection(base, 'people'), (s) => setPeople(s.docs.map((d) => ({ ...d.data(), key: d.id }))), fail),
      onSnapshot(collection(base, 'members'), (s) => setMembers(s.docs.map((d) => ({ ...d.data(), uid: d.id }))), fail),
      onSnapshot(
        query(collection(base, 'participations'), where('date', '>=', desdeISO(4))),
        (s) => setParticipations(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
        fail,
      ),
      onSnapshot(
        query(collection(db, 'library'), where('churchId', '==', churchId)),
        (s) => setMyShares(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
        () => setMyShares([]),
      ),
    ];
    return () => subs.forEach((u) => u());
  }, [churchId, Boolean(mySession)]); // eslint-disable-line react-hooks/exhaustive-deps

  // En vivo: lo que el director está mostrando ahora (un solo documento por iglesia).
  const [live, setLive] = useState(undefined); // undefined = cargando
  useEffect(() => {
    if (!mySession) return undefined;
    return onSnapshot(doc(db, 'churches', churchId, 'live', 'actual'), (s) => setLive(s.exists() ? s.data() : null), () => setLive(null));
  }, [churchId, Boolean(mySession)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nombre real de la iglesia (como quedó escrito al crearla).
  const [churchDoc, setChurchDoc] = useState(null);
  useEffect(() => {
    if (!mySession) return undefined;
    return onSnapshot(doc(db, 'churches', churchId), (s) => setChurchDoc(s.data() || null), () => {});
  }, [churchId, Boolean(mySession)]); // eslint-disable-line react-hooks/exhaustive-deps

  // El perfil que vale es el del miembro (members); la ficha (people) es lo que se muestra.
  // Fichas sin cuenta (datos de prueba) se ven con su perfil guardado.
  const people = useMemo(() => {
    const roleOf = Object.fromEntries(members.map((m) => [m.uid, m.role]));
    return peopleDocs
      .filter((p) => !p.uid || roleOf[p.key]) // quien salió de la iglesia ya no aparece
      .map((p) => (p.uid ? { ...p, role: roleOf[p.key] } : p));
  }, [peopleDocs, members]);
  // Roles extra de cada cuenta (Pastor, Coordinador de asistencia). Van aparte: no son parte de la ficha.
  const perfilesPorUid = useMemo(() => new Map(members.map((m) => [m.uid, m.perfiles || []])), [members]);
  const person = mySession ? people.find((p) => p.key === mySession.key) : null;

  // Inscripciones con el nombre actual de cada persona. En los eventos que vienen no aparece
  // quien ya no es miembro (en el historial sí queda).
  const participacionesVisibles = useMemo(() => {
    const nombre = Object.fromEntries(people.map((p) => [p.key, p.name]));
    const hoy = new Date().toISOString().slice(0, 10);
    return participations
      .filter((p) => nombre[p.personKey] !== undefined || (p.date || '') < hoy)
      .map((p) => (nombre[p.personKey] && nombre[p.personKey] !== p.name ? { ...p, name: nombre[p.personKey] } : p));
  }, [participations, people]);
  // Propuestas del líder ("te proponemos servir en…") que la persona todavía no acepta, o que rechazó.
  // No cuentan como voluntarios hasta que la persona acepta.
  const confirmadas = useMemo(() => participacionesVisibles.filter((p) => !p.estado), [participacionesVisibles]);
  const propuestas = useMemo(() => participacionesVisibles.filter((p) => p.estado), [participacionesVisibles]);

  // Favoritas: un documento por persona que solo esa persona puede leer.
  const myKey = mySession?.key;
  useEffect(() => {
    if (!myKey) return undefined;
    return onSnapshot(doc(db, 'churches', churchId, 'favorites', myKey), (s) => { setFavorites(s.data()?.songs || []); setMyNotesState(s.data()?.notes || {}); }, () => setFavorites([]));
  }, [churchId, myKey]);

  const col = useCallback((name) => collection(db, 'churches', churchId, name), [churchId]);
  const report = useCallback((e) => setError(`No se pudo guardar: ${e.message}`), []);

  const saveSong = useCallback((song) => {
    // Si ya está compartida, la copia de la comunidad se pone al día sola.
    const copia = song.id && compartidas.current.find((x) => x.songId === song.id);
    if (copia && compartidaAtrasada(copia, song)) compartirRef.current(song).catch(() => {});
    const ref = song.id ? doc(col('songs'), song.id) : doc(col('songs'));
    setDoc(ref, { ...sinId(song), updatedAt: Date.now(), ...(song.id || song.createdAt ? {} : { createdAt: Date.now() }) }).catch(report);
    return ref.id;
  }, [col, report]);

  // Devuelve una promesa: si Firebase no deja borrar (p. ej. por permisos), la página muestra el error.
  const deleteSong = useCallback(async (id) => {
    await deleteDoc(doc(col('songs'), id));
    deleteDoc(doc(db, 'library', `${churchId}__${id}`)).catch(() => {});
    events.filter((e) => e.items.some((i) => i.songId === id)).forEach((e) => {
      setDoc(doc(col('events'), e.id), { ...sinId(e), items: e.items.filter((i) => i.songId !== id) }).catch(report);
    });
  }, [col, events, report, churchId]);

  const saveEvent = useCallback((event) => {
    const ref = event.id ? doc(col('events'), event.id) : doc(col('events'));
    setDoc(ref, { items: [], notes: '', ...sinId(event) }).catch(report);
    return ref.id;
  }, [col, report]);

  /**
   * Borra un evento. Si ya se tomó asistencia, sale de Adora pero queda guardado en Asistencia (soloAsistencia):
   * sin el evento, esa asistencia quedaría perdida y los gráficos perderían la reunión.
   * `conAsistencia: false` lo borra igual (Asistencia → Eliminar este servicio, que ya borró la asistencia).
   */
  const deleteEvent = useCallback(async (id, { conAsistencia = true } = {}) => {
    const ev = events.find((e) => e.id === id);
    const r = doc(col('events'), id);
    if (conAsistencia && ev && !ev.soloAsistencia && await tieneAsistencia(churchId, ev)) await updateDoc(r, { soloAsistencia: true, items: [] });
    else await deleteDoc(r);
    participations.filter((p) => p.eventId === id).forEach((p) => deleteDoc(doc(col('participations'), p.id)).catch(() => {}));
  }, [col, events, churchId, participations]);

  /** Inscribirse (o cambiar de rol) en un evento. Uno solo por persona y evento. */
  const joinEvent = useCallback((event, role, person) => {
    setDoc(doc(col('participations'), participationId(event.id, person.key)), {
      eventId: event.id, personKey: person.key, name: person.name, role, group: grupoDe(role), date: event.date, at: Date.now(),
    }).catch(report);
  }, [col, report]);

  /** El líder propone a alguien para servir; la persona después acepta o dice que no puede. */
  const proponer = useCallback((event, role, person, porNombre) => {
    setDoc(doc(col('participations'), participationId(event.id, person.key)), {
      eventId: event.id, personKey: person.key, name: person.name, role, group: grupoDe(role), date: event.date, at: Date.now(),
      estado: 'propuesta', por: porNombre || '',
    }).catch(report);
  }, [col, report]);

  /** La persona no puede servir: queda marcado para que el líder lo vea (no cuenta como voluntario). */
  const rechazarPropuesta = useCallback((p) => {
    setDoc(doc(col('participations'), p.id), {
      eventId: p.eventId, personKey: p.personKey, name: p.name, role: p.role, group: p.group || grupoDe(p.role), date: p.date || '', at: Date.now(),
      estado: 'rechazada', por: p.por || '',
    }).catch(report);
  }, [col, report]);

  const leaveEvent = useCallback((eventId, personKey) => {
    deleteDoc(doc(col('participations'), participationId(eventId, personKey))).catch(report);
  }, [col, report]);

  // Contador de oraciones por el proyecto (uno para toda la app).
  const [prayers, setPrayers] = useState(null);
  useEffect(() => {
    if (!myKey) return undefined;
    return onSnapshot(doc(db, 'stats', 'oracion'), (s) => setPrayers(s.data()?.count || 0), () => setPrayers(null));
  }, [myKey]);
  const pray = useCallback(() => {
    setDoc(doc(db, 'stats', 'oracion'), { count: increment(1) }, { merge: true }).catch(report);
  }, [report]);

  /** Cambiar el nombre que ven los demás (la persona sigue siendo la misma). */
  const updateMyName = useCallback((name) => cambiarMiNombre(name), []);

  /** Mi foto (en mi cuenta y en todas mis iglesias). */
  const setMyPhoto = useCallback((photo) => guardarMiFoto(photo), []);

  /** El Administrador quita la foto de alguien (por ejemplo, si no es apropiada). */
  const removePhoto = useCallback((key) => updateDoc(personRef(churchId, key), { photo: deleteField() }).catch(report), [churchId, report]);

  /** Logo de la iglesia (solo el Administrador). null lo quita. */
  const setChurchLogo = useCallback((logo) => updateDoc(doc(db, 'churches', churchId), { logo: logo || deleteField() }), [churchId]);

  /**
   * Día y hora del servicio de cada semana. El que la app ya había creado para estos días se cambia también,
   * salvo que haya que moverlo de día y ya tenga canciones, notas o personas anotadas ({ quedo: true }).
   */
  const guardarServicio = useCallback(async (servicio) => {
    const b = writeBatch(db);
    b.update(doc(db, 'churches', churchId), { servicio });
    const m = servicioPorMover(events, servicioDe(churchDoc), servicio);
    let mover = Boolean(m?.vacio);
    if (mover && m.cambios.date) {
      const anotados = await Promise.all(['participations', 'turnosEstacion'].map((c) => getDocs(query(col(c), where('eventId', '==', m.ev.id), limit(1)))));
      mover = anotados.every((s) => s.empty);
    }
    if (mover) b.update(doc(col('events'), m.ev.id), m.cambios);
    await b.commit();
    return { quedo: Boolean(m) && !mover };
  }, [churchId, churchDoc, events, col]);

  /** Equipos en los que sirvo (para inscribirme más rápido en los eventos). */
  const setMyTeams = useCallback((teams) => {
    if (!myKey) return;
    updateDoc(personRef(churchId, myKey), { teams: teams.slice(0, 12) }).catch(report);
  }, [churchId, myKey, report]);

  const toggleFavorite = useCallback((songId) => {
    if (!myKey) return;
    const next = favorites.includes(songId) ? favorites.filter((x) => x !== songId) : [...favorites, songId];
    setFavorites(next);
    setDoc(doc(col('favorites'), myKey), { songs: next.slice(-500) }, { merge: true }).catch(report);
  }, [myKey, favorites, col, report]);

  /** Mis notas de una canción (solo yo las veo). */
  const setMyNotes = useCallback((songId, list) => {
    if (!myKey) return;
    setMyNotesState((n) => ({ ...n, [songId]: list }));
    setDoc(doc(col('favorites'), myKey), { notes: { [songId]: list.slice(0, 40) } }, { merge: true }).catch(report);
  }, [myKey, col, report]);

  /** El administrador cambia el perfil (Director o Colaborador). */
  const setPersonRole = useCallback(async (key, role) => {
    const b = writeBatch(db);
    b.update(personRef(churchId, key), { role });
    if (members.some((m) => m.uid === key)) b.update(memberRef(churchId, key), { role });
    await b.commit();
  }, [churchId, members]);

  /** El administrador saca a alguien de la iglesia. */
  const removePerson = useCallback(async (key) => {
    try {
      const hoy = new Date().toISOString().slice(0, 10);
      await Promise.all(participations.filter((p) => p.personKey === key && (p.date || '') >= hoy)
        .map((p) => deleteDoc(doc(col('participations'), p.id)).catch(() => {})));
      const batch = writeBatch(db);
      if (members.some((m) => m.uid === key)) batch.delete(memberRef(churchId, key));
      batch.delete(personRef(churchId, key));
      await batch.commit();
    } catch (e) { report(e); throw e; }
  }, [churchId, members, report, participations, col]);

  /** Sube canciones de este equipo a la iglesia, saltando títulos que ya existen. */
  const uploadLocal = useCallback(async ({ songs: localSongs }) => {
    const existing = new Set(songs.map((s) => normalize(s.title)));
    const nuevas = localSongs.filter((s) => !existing.has(normalize(s.title)));
    await commitAll(nuevas.map((s) => (b) => b.set(doc(col('songs')), { ...sinId(s), updatedAt: Date.now(), createdAt: s.createdAt || Date.now() })));
    return nuevas.length;
  }, [songs, col]);

  // ---------- Biblioteca compartida ----------
  // Junto con la canción se escribe un registro que nadie puede cambiar: quién fue, cuándo, con qué letra y qué declaración aceptó.
  const miNombre = (person?.name || mySession?.name || '').slice(0, 60);
  const guardarCompartida = useCallback((song, copia) => {
    const registro = doc(collection(db, 'registroCanciones'));
    const nuevaLetra = !copia || copia.content !== (song.content || '');
    const b = writeBatch(db);
    if (nuevaLetra) {
      b.set(registro, {
        uid: user.uid, nombre: miNombre, email: user.email || '', churchId, songId: song.id, title: song.title, letra: song.content || '',
        accion: copia ? 'cambia' : 'agrega', texto: copia ? '' : DECLARACION, at: serverTimestamp(),
      });
    }
    b.set(doc(db, 'library', `${churchId}__${song.id}`), {
      churchId, churchName: churchDoc?.name || churchName, songId: song.id,
      title: song.title, author: song.author || '', key: song.key || '', content: song.content || '',
      ...(song.order?.length ? { order: song.order } : {}),
      sharedBy: copia ? copia.sharedBy || '' : miNombre, ...(copia?.confirmed ? { confirmed: true } : {}),
      ...(nuevaLetra ? { registro: registro.id } : copia.registro ? { registro: copia.registro } : {}), sharedAt: Date.now(),
    });
    return b.commit();
  }, [churchId, churchName, churchDoc?.name, miNombre, user.uid, user.email]);
  /** Compartir una canción. Solo se llama después de que la persona aceptó la DECLARACION. */
  const shareSong = useCallback((song) => guardarCompartida(song, null), [guardarCompartida]);
  const updateShare = useCallback((song) => guardarCompartida(song, compartidas.current.find((x) => x.songId === song.id)), [guardarCompartida]);
  compartidas.current = myShares;
  compartirRef.current = updateShare;

  const unshareSong = useCallback(
    (songId) => deleteDoc(doc(db, 'library', `${churchId}__${songId}`)).catch(report),
    [churchId, report],
  );

  /** Todas las canciones compartidas por otras iglesias. */
  const loadLibrary = useCallback(async () => {
    const snap = await getDocs(collection(db, 'library'));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id })).filter((x) => x.churchId !== churchId);
  }, [churchId]);

  /** Agrega los himnos de ejemplo (dominio público) que la iglesia todavía no tenga. */
  const addExamples = useCallback(async () => {
    const titles = new Set(songs.map((s) => normalize(s.title)));
    const ids = new Set(songs.map((s) => s.id));
    const b = writeBatch(db);
    let added = 0;
    for (const s of cancionesEjemplo) {
      if (titles.has(normalize(s.title)) || ids.has(s.id)) continue;
      b.set(doc(col('songs'), s.id), { ...sinId(s), updatedAt: Date.now(), createdAt: s.createdAt || Date.now() });
      added++;
    }
    if (added) await b.commit();
    return added;
  }, [songs, col]);

  // ---------- Código de acceso (solo el administrador) ----------
  const getAccessCode = useCallback(async () => (await getDoc(doc(db, 'churches', churchId))).data()?.accessCode || '', [churchId]);
  /** Cambiar (o quitar) el código. El nuevo se anota en codes/ y el viejo se borra. */
  const setAccessCode = useCallback(async (code) => {
    const nuevo = code ? cleanCode(code) : '';
    const viejo = (await getDoc(doc(db, 'churches', churchId))).data()?.accessCode || '';
    if (nuevo && nuevo !== viejo) {
      const usado = await getDoc(codeRef(nuevo)).catch(() => null);
      if (usado?.exists() && usado.data().churchId !== churchId) throw new Error('Ese código ya lo usa otra iglesia. Elige otro o toca "Generar al azar".');
    }
    const b = writeBatch(db);
    b.update(doc(db, 'churches', churchId), { accessCode: nuevo || deleteField() });
    if (nuevo) b.set(codeRef(nuevo), { churchId });
    if (viejo && viejo !== nuevo) b.delete(codeRef(viejo));
    await b.commit();
  }, [churchId]);

  // Iglesias creadas antes de que existieran los códigos únicos: anotar su código (solo el Administrador).
  useEffect(() => {
    if (mySession?.role !== 'admin' || !churchDoc?.accessCode) return;
    const code = churchDoc.accessCode;
    getDoc(codeRef(code)).then(async (snap) => {
      if (snap.exists() && snap.data().churchId === churchId) return;
      if (snap.exists()) { // otra iglesia ya lo usa: darle uno nuevo
        await setAccessCode(randomCode());
        return;
      }
      await setDoc(codeRef(code), { churchId });
    }).catch(() => {});
  }, [mySession?.role, churchDoc?.accessCode, churchId, setAccessCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Iglesia de prueba: llenar con datos inventados y reiniciar ----------
  const isTest = churchId === PRUEBA_ID;
  const fillTestData = useCallback(async () => {
    if (!isTest) throw new Error('Solo en la iglesia de prueba.');
    const d = datosPrueba();
    const ops = [
      ...d.people.filter((p) => p.key !== mySession?.key).map(({ key, ...p }) => (b) => {
        const { miembro, estado, motivoInactivo, fechaInactivo, tipo, ...publico } = p;
        b.set(personRef(churchId, key), publico);
        const privado = {};
        if (miembro !== undefined) privado.miembro = miembro === true;
        if (estado !== undefined) privado.estado = estado === 'inactivo' ? 'inactivo' : 'activo';
        if (motivoInactivo !== undefined) privado.motivoInactivo = String(motivoInactivo || '').slice(0, 60);
        if (fechaInactivo !== undefined) privado.fechaInactivo = String(fechaInactivo || '').slice(0, 10);
        if (Object.keys(privado).length) b.set(doc(db, 'churches', churchId, 'estadoPersonas', key), privado);
        if (tipo !== undefined) b.set(doc(db, 'churches', churchId, 'clasificacionPersonas', key), { tipo: String(tipo || '').slice(0, 20) });
      }),
      ...d.songs.map((s) => (b) => b.set(doc(col('songs'), s.id), { ...sinId(s), updatedAt: Date.now(), createdAt: s.createdAt || Date.now() })),
      ...d.events.map((e) => (b) => b.set(doc(col('events'), e.id), sinId(e))),
    ];
    await commitAll(ops);
    // Las inscripciones necesitan que los eventos ya existan.
    await commitAll(d.participations.map((p) => (b) => b.set(doc(col('participations'), p.id), sinId(p))));
    return d;
  }, [isTest, churchId, col, mySession?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const resetTestChurch = useCallback(async () => {
    if (!isTest) throw new Error('Solo en la iglesia de prueba.');
    const [ps, ss, es, estados] = await Promise.all(['participations', 'songs', 'events', 'estadoPersonas', 'clasificacionPersonas'].map((n) => getDocs(col(n))));
    await commitAll([...ps.docs, ...ss.docs, ...es.docs, ...estados.docs].map((d) => (b) => b.delete(d.ref)));
    await commitAll(people.filter((p) => p.key !== mySession?.key && p.role !== 'admin').map((p) => (b) => b.delete(personRef(churchId, p.key))));
  }, [isTest, churchId, col, people, mySession?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  /** El director empieza a pasar la letra, o avisa en qué canción y sección va. */
  const publishLive = useCallback((data) => {
    if (!mySession) return;
    setDoc(doc(db, 'churches', churchId, 'live', 'actual'), datosEnVivo({ ...data, by: user.uid, byName: mySession.name })).catch(report);
  }, [churchId, user.uid, mySession?.name, report]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Terminar el modo en vivo (solo si lo estoy pasando yo, para no cortarle a otro director). */
  const stopLive = useCallback(() => {
    if (!live?.active || live.by !== user.uid) return;
    setDoc(doc(db, 'churches', churchId, 'live', 'actual'), datosEnVivo({ ...live, by: user.uid, byName: live.byName, active: false })).catch(() => {});
  }, [churchId, user.uid, live]);

  // "Ver la app como…" (solo el Súper admin): cambia el perfil que se muestra en este equipo, no la cuenta.
  const esDuenoReal = Boolean(churchDoc?.ownerUid) && churchDoc.ownerUid === user.uid;
  const [vistaId, setVistaId] = useState(() => { try { return sessionStorage.getItem(`vistaComo:${churchId}`) || ''; } catch { return ''; } });
  const setVistaComo = useCallback((id) => {
    setVistaId(id || '');
    try { if (id) sessionStorage.setItem(`vistaComo:${churchId}`, id); else sessionStorage.removeItem(`vistaComo:${churchId}`); } catch { /* sin almacenamiento */ }
  }, [churchId]);
  const vistaComo = esDuenoReal ? vistaPorId(vistaId) : null;
  const role = vistaComo ? vistaComo.role : mySession?.role || 'colaborador';
  // Plan de la iglesia. Vencido = solo lectura (las reglas de Firebase hacen cumplir lo mismo).
  const plan = useMemo(() => planDe(churchDoc || {}), [churchDoc]);
  const soloLectura = estadoPlan(plan).vencido;
  const can = useMemo(() => {
    const c = ROLES[role] || ROLES.colaborador;
    return soloLectura ? { ...c, edit: false, delete: false, events: false } : c;
  }, [role, soloLectura]);
  const me = mySession === undefined ? undefined : expired ? null : mySession && { name: person?.name || mySession.name, key: mySession.key, teams: person?.teams || [], photo: person?.photo || '' };
  const church = { id: churchId, name: churchDoc?.name || churchName, ownerUid: churchDoc?.ownerUid, logo: churchDoc?.logo || '', createdAt: churchDoc?.createdAt?.toMillis?.() || null, servicio: churchDoc ? servicioDe(churchDoc) : null };

  const value = useMemo(() => ({
    mode: 'cloud', churchId, church, me, role, can, people, songs, events, eventsReady, participations: confirmadas, propuestas, proponer, rechazarPropuesta, error,
    clearError: () => setError(''), saveSong, deleteSong, saveEvent, deleteEvent, joinEvent, leaveEvent, setPersonRole, removePerson, uploadLocal, addExamples, myShares, shareSong, updateShare, unshareSong, loadLibrary,
    favorites, toggleFavorite, prayers, pray, updateMyName, setMyTeams, setMyPhoto, removePhoto, setChurchLogo, guardarServicio, isTest, fillTestData, resetTestChurch, getAccessCode, setAccessCode, plan, soloLectura, myNotes, setMyNotes, live, publishLive, stopLive, myUid: user.uid,
    perfilesPorUid,
    misPerfiles: vistaComo ? vistaComo.perfiles : mySession?.perfiles || [], vistaComo, setVistaComo, esDuenoReal,
  }), [vistaComo, setVistaComo, esDuenoReal, churchId, church.name, church.logo, church.createdAt, church.servicio?.dia, church.servicio?.hora, church.servicio?.elegido, me?.name, me?.key, me?.photo, setMyPhoto, removePhoto, setChurchLogo, guardarServicio, expired, role, can, people, songs, events, eventsReady, confirmadas, propuestas, proponer, rechazarPropuesta, error, saveSong, deleteSong, saveEvent, deleteEvent, joinEvent, leaveEvent, setPersonRole, removePerson, uploadLocal, addExamples, myShares, shareSong, updateShare, unshareSong, loadLibrary, favorites, toggleFavorite, prayers, pray, updateMyName, setMyTeams, person?.teams?.join('|'), isTest, fillTestData, resetTestChurch, getAccessCode, setAccessCode, plan, soloLectura, myNotes, setMyNotes, live, publishLive, stopLive, user.uid, (mySession?.perfiles || []).join('|'), perfilesPorUid]); // eslint-disable-line react-hooks/exhaustive-deps

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
