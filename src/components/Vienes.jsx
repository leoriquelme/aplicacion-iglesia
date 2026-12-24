// "¿Vienes el domingo?": confirmar con un toque si voy al próximo servicio y a cuántos traigo.
// En Mi iglesia se ve siempre, con el total. En el lobby (breve) solo mientras no he respondido.
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import { MAX_TRAE, confirmacionId, cuandoEs, diaYMes, respuesta, servicioPorConfirmar, textoTotales, textoTrae, totales } from '../lib/confirmar.js';
import { entradaPermisos, permisosDe } from '../congrega/permisos.js';
import { useEquipoEstacion } from '../congrega/estacion.jsx';
import Avatares, { Avatar } from './Avatares.jsx';

/** Respuestas de un servicio. null = todavía no se sabe, o las reglas publicadas aún no lo permiten. */
function useRespuestas(churchId, evento, filtro, valor, activo = true) {
  const [lista, setLista] = useState(null);
  const { id, date } = evento || {};
  useEffect(() => {
    setLista(null);
    if (!churchId || !id || !activo) return undefined;
    const base = [collection(db, 'churches', churchId, 'confirmaciones'), where('eventId', '==', id)];
    return onSnapshot(filtro ? query(...base, where(filtro, '==', valor)) : query(...base),
      (s) => setLista(s.docs.map((d) => d.data()).filter((r) => r.date === date)), () => setLista(null));
  }, [churchId, id, date, filtro, valor, activo]);
  return lista;
}

export default function Vienes({ breve = false }) {
  const { mode, church, churchId, myUid, events = [], people = [], role, misPerfiles, vistaComo, soloLectura } = useStore();
  const activa = mode === 'cloud' && Boolean(church) && !soloLectura;
  const evento = activa ? servicioPorConfirmar(events) : null;
  const equipo = useEquipoEstacion(activa && !breve ? churchId : null);
  const p = permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, equipo.get(myUid)?.estado === 'aceptado'));
  const lider = p.pastor || p.marca;
  const mias = useRespuestas(churchId, evento, 'uid', myUid);
  // En el lobby no se cuenta a nadie: solo se pregunta.
  const todas = useRespuestas(churchId, evento, lider ? '' : 'va', lider ? '' : true, !breve);
  const [tocado, setTocado] = useState(false);
  const [trae, setTrae] = useState(false);
  const [error, setError] = useState('');

  const mia = mias?.[0];
  if (!evento || !mias || (breve && mia && !tocado)) return null;

  const guardar = (cambio) => {
    setTocado(true); setError('');
    const r = respuesta(evento, myUid, { va: true, adultos: mia?.adultos, ninos: mia?.ninos, ...cambio });
    if (!r.va) setTrae(false);
    setDoc(doc(db, 'churches', churchId, 'confirmaciones', confirmacionId(evento.id, myUid)), r)
      .catch((e) => setError(`No se pudo guardar: ${e.message}`));
  };
  const n = (mia?.adultos || 0) + (mia?.ninos || 0);
  const cuando = cuandoEs(evento.date);
  // Quien ya salió de la iglesia no cuenta.
  const nombres = new Map(people.map((x) => [x.key, x]));
  const cuentan = (todas || []).filter((r) => nombres.has(r.uid));
  const van = cuentan.filter((r) => r.va); const noVan = cuentan.filter((r) => !r.va);
  const persona = (r) => ({ key: r.uid, name: nombres.get(r.uid).name });

  return (
    <section className="card vienes" aria-label={`¿Vienes ${cuando}?`}>
      <div>
        <h2>¿Vienes {cuando}?</h2>
        <p className="muted small">{evento.name} · {diaYMes(evento.date)}{evento.time ? ` · ${evento.time}` : ''}</p>
      </div>
      <div className="vienes-botones">
        <button type="button" className={`btn vienes-voy${mia?.va ? ' elegido' : ''}`} aria-pressed={mia?.va === true} onClick={() => guardar({ va: true })}>{mia?.va ? '✓ Voy' : 'Voy'}</button>
        <button type="button" className={`btn vienes-no${mia && !mia.va ? ' elegido' : ''}`} aria-pressed={mia?.va === false} onClick={() => guardar({ va: false })}>No puedo</button>
        {mia?.va && <button type="button" className="btn" aria-expanded={trae} aria-label={n ? `Traigo a ${textoTrae(mia)}. Cambiar` : 'Traigo a alguien'} onClick={() => setTrae(!trae)}>{n ? `+${n}` : '+ Traigo a alguien'}</button>}
      </div>
      {mia?.va && trae && (
        <div className="vienes-trae">
          <Contador nombre="Adultos" valor={mia.adultos} onCambio={(adultos) => guardar({ adultos })} />
          <Contador nombre="Niños" valor={mia.ninos} onCambio={(ninos) => guardar({ ninos })} />
          <p className="muted small">Cuenta solo a quienes no van a responder en su propia app.</p>
        </div>
      )}
      {breve && mia && <p className="muted small" role="status">{mia.va ? '¡Nos vemos!' : 'Gracias por avisar.'} Puedes cambiarlo en Mi iglesia.</p>}
      {!breve && todas && (
        <div className="vienes-total">
          <Avatares people={van.map(persona)} max={6} size="sm" />
          <span className="muted">{textoTotales(totales(cuentan))}</span>
        </div>
      )}
      {!breve && lider && cuentan.length > 0 && (
        <details className="vienes-quienes">
          <summary>Ver quiénes</summary>
          <Grupo titulo="Van" lista={van} persona={persona} />
          <Grupo titulo="No pueden" lista={noVan} persona={persona} />
        </details>
      )}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
    </section>
  );
}

function Contador({ nombre, valor, onCambio }) {
  return (
    <div className="vienes-contador" role="group" aria-label={nombre}>
      <span>{nombre}</span>
      <button type="button" className="btn" disabled={valor <= 0} aria-label={`Quitar de ${nombre}`} onClick={() => onCambio(valor - 1)}>−</button>
      <strong aria-live="polite">{valor}</strong>
      <button type="button" className="btn" disabled={valor >= MAX_TRAE} aria-label={`Sumar a ${nombre}`} onClick={() => onCambio(valor + 1)}>+</button>
    </div>
  );
}

function Grupo({ titulo, lista, persona }) {
  if (!lista.length) return null;
  const filas = lista.map((r) => ({ r, p: persona(r) })).sort((a, b) => a.p.name.localeCompare(b.p.name));
  return (
    <>
      <h3>{titulo} · {lista.length}</h3>
      <ul>
        {filas.map(({ r, p }) => (
          <li key={r.uid}><Avatar name={p.name} personKey={p.key} size="sm" /> <span>{p.name}</span>{textoTrae(r) && <span className="muted small">con {textoTrae(r)}</span>}</li>
        ))}
      </ul>
    </>
  );
}
