// Equipo de estación (Encargados de asistencia) y sus turnos.
// equipoEstacion/{uid}: { estado: 'solicitud' | 'invitado' | 'aceptado', por, at, nombre }  ('solicitud' = la persona pidió entrar)
// turnosEstacion/{evento__uid}: { eventId, uid, nombre, date, estado: 'ofrecido' | 'aprobado', at, por }
// Funciona dentro y fuera de Congrega (también se usa en el Inicio de Adora).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import { formatLong, sortEvents, todayISO } from '../lib/dates.js';
import { MAX_EQUIPO_ESTACION, entradaPermisos, permisosDe } from './permisos.js';
import './congrega.css';

const col = (c, n) => collection(db, 'churches', c, n);
export const turnoId = (eventId, uid) => `${eventId}__${uid}`;

/** Equipo de estación de la iglesia: Map uid → { estado, por, at, nombre }. */
export function useEquipoEstacion(churchId) {
  const [equipo, setEquipo] = useState(new Map());
  useEffect(() => {
    if (!churchId) return undefined;
    return onSnapshot(col(churchId, 'equipoEstacion'), (s) => setEquipo(new Map(s.docs.map((d) => [d.id, d.data()]))), () => setEquipo(new Map()));
  }, [churchId]);
  return equipo;
}

/** Turnos de estación: todos (Administrador o Administrativo) o solo los míos. Map id → turno. */
export function useTurnos(churchId, myUid, todos, activo = true) {
  const [turnos, setTurnos] = useState(new Map());
  useEffect(() => {
    if (!churchId || !myUid || !activo) { setTurnos(new Map()); return undefined; }
    const q = todos ? col(churchId, 'turnosEstacion') : query(col(churchId, 'turnosEstacion'), where('uid', '==', myUid));
    return onSnapshot(q, (s) => setTurnos(new Map(s.docs.map((d) => [d.id, { ...d.data(), id: d.id }]))), () => setTurnos(new Map()));
  }, [churchId, myUid, todos, activo]);
  return turnos;
}

/** Anota un cambio en el registro (lo lee solo el Súper admin). Nunca hace fallar la acción. */
export function registrar(churchId, myUid, nombre, accion, persona = '', detalle = '') {
  if (!churchId || !myUid) return Promise.resolve();
  return addDoc(col(churchId, 'registro'), {
    at: Date.now(), uid: myUid, nombre: String(nombre || '').slice(0, 60), accion: String(accion).slice(0, 60),
    persona: String(persona || '').slice(0, 80), detalle: String(detalle || '').slice(0, 300),
  }).catch(() => {});
}

export const estacion = {
  invitar: (c, uid, nombre, por) => setDoc(doc(db, 'churches', c, 'equipoEstacion', uid), { estado: 'invitado', por, at: Date.now(), nombre: String(nombre || '').slice(0, 60) }),
  pedir: (c, uid, nombre) => setDoc(doc(db, 'churches', c, 'equipoEstacion', uid), { estado: 'solicitud', por: uid, at: Date.now(), nombre: String(nombre || '').slice(0, 60) }),
  aceptarSolicitud: (c, uid, por) => updateDoc(doc(db, 'churches', c, 'equipoEstacion', uid), { estado: 'aceptado', at: Date.now(), por }),
  quitar: (c, uid) => deleteDoc(doc(db, 'churches', c, 'equipoEstacion', uid)),
  aceptar: (c, uid) => updateDoc(doc(db, 'churches', c, 'equipoEstacion', uid), { estado: 'aceptado', at: Date.now() }),
  ofrecer: (c, ev, uid, nombre, estado = 'ofrecido', por = '') => setDoc(doc(db, 'churches', c, 'turnosEstacion', turnoId(ev.id, uid)), {
    eventId: ev.id, uid, nombre: String(nombre || '').slice(0, 60), date: ev.date || '', estado, at: Date.now(), ...(por ? { por } : {}),
  }),
  aprobar: (c, id, por) => updateDoc(doc(db, 'churches', c, 'turnosEstacion', id), { estado: 'aprobado', at: Date.now(), por }),
  quitarTurno: (c, id) => deleteDoc(doc(db, 'churches', c, 'turnosEstacion', id)),
};

/** Eventos de hoy en adelante (próximas 3 semanas). */
export function proximosEventos(events, hoy = todayISO()) {
  const hasta = new Date(`${hoy}T12:00:00`); hasta.setDate(hasta.getDate() + 21);
  const lim = hasta.toISOString().slice(0, 10);
  return sortEvents(events.filter((e) => e.date && e.date >= hoy && e.date <= lim && !e.soloAsistencia), 1);
}

/**
 * Avisos de la estación para el Inicio:
 * - invitación a tomar asistencia (aceptar o no),
 * - a quien está en el equipo: servicios próximos para ofrecerse (solo en el lobby, con `ofrecer`; en Asistencia está la pestaña Turnos),
 * - al Administrador y al Administrativo de asistencia: ofrecimientos por aprobar.
 */
export function AvisosEstacion({ ofrecer = false }) {
  const { mode, churchId, myUid, role, misPerfiles = [], church, events = [], me, vistaComo } = useStore();
  const equipo = useEquipoEstacion(mode === 'cloud' ? churchId : null);
  const mio = equipo.get(myUid);
  const p = permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, mio?.estado === 'aceptado'));
  const turnos = useTurnos(churchId, myUid, p.asisAdmin, mode === 'cloud' && (p.asisAdmin || Boolean(mio)));
  const [error, setError] = useState('');
  const hoy = todayISO();
  const proximos = useMemo(() => proximosEventos(events, hoy), [events, hoy]);
  if (mode !== 'cloud' || !churchId) return null;
  const falla = (e) => setError(`No se pudo: ${e.message}`);
  const nombre = me?.name || '';
  const porAprobar = p.asisAdmin ? [...turnos.values()].filter((t) => t.estado === 'ofrecido' && (t.date || '') >= hoy) : [];
  // Quienes pidieron entrar al equipo: le llegan al Coordinador de asistencia y siempre al Administrador.
  const solicitudes = p.asisAdmin ? [...equipo.entries()].filter(([, e]) => e.estado === 'solicitud') : [];
  const enEquipo = [...equipo.values()].filter((e) => e.estado !== 'solicitud').length;
  const libres = ofrecer && mio?.estado === 'aceptado' ? proximos.filter((e) => !turnos.has(turnoId(e.id, myUid))).slice(0, 2) : [];
  if (mio?.estado !== 'invitado' && !porAprobar.length && !libres.length && !solicitudes.length) return null;
  const quienInvita = mio?.por && mio.por !== myUid ? 'Te invitaron' : 'Te invitamos';

  return (
    <section className="card bloque-propuestas cg-avisos-estacion">
      {mio?.estado === 'invitado' && (
        <div className="cg-stack">
          <h2>📋 {quienInvita} a tomar asistencia</h2>
          <p className="muted">Serías parte del equipo de asistencia: te ofreces para un servicio y, si se aprueba, ese día marcas quién llegó.</p>
          <div className="cg-row">
            <button type="button" className="btn primary" onClick={() => estacion.aceptar(churchId, myUid).then(() => registrar(churchId, myUid, nombre, 'Aceptó entrar al equipo de asistencia')).catch(falla)}>Acepto</button>
            <button type="button" className="btn ghost" onClick={() => estacion.quitar(churchId, myUid).catch(falla)}>Ahora no</button>
          </div>
        </div>
      )}
      {libres.map((ev) => (
        <div key={ev.id} className="cg-row cg-entre">
          <span><strong>¿Tomas asistencia?</strong><br /><span className="muted">{ev.name || 'Servicio'} · {formatLong(ev.date)}</span></span>
          <button type="button" className="btn small primary" onClick={() => estacion.ofrecer(churchId, ev, myUid, nombre).catch(falla)}>Me ofrezco</button>
        </div>
      ))}
      {solicitudes.map(([uid, e]) => (
        <div key={uid} className="cg-row cg-entre">
          <span><strong>{e.nombre || 'Alguien'} quiere ayudar a tomar asistencia</strong><br /><span className="muted">{enEquipo >= MAX_EQUIPO_ESTACION ? `El equipo está completo (${MAX_EQUIPO_ESTACION}): quita a alguien en Asistencia → Turnos para aceptarlo.` : 'Si aceptas, entra al equipo de asistencia.'}</span></span>
          <span className="cg-row">
            <button type="button" className="btn small primary" disabled={enEquipo >= MAX_EQUIPO_ESTACION} onClick={() => estacion.aceptarSolicitud(churchId, uid, myUid).then(() => registrar(churchId, myUid, nombre, 'Aceptó en el equipo de asistencia', e.nombre)).catch(falla)}>Aceptar</button>
            <button type="button" className="btn small ghost" onClick={() => estacion.quitar(churchId, uid).catch(falla)}>No por ahora</button>
          </span>
        </div>
      ))}
      {porAprobar.length > 0 && (
        <div className="cg-row cg-entre">
          <span><strong>{porAprobar.length === 1 ? `${porAprobar[0].nombre} se ofrece` : `${porAprobar.length} personas se ofrecen`} para tomar asistencia</strong><br /><span className="muted">Apruébalo en Asistencia → Turnos.</span></span>
          <Link className="btn small primary" to="/asistencia/turnos">Revisar</Link>
        </div>
      )}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
    </section>
  );
}
