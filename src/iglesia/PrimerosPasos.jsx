// Guía para echar a andar una iglesia nueva. Los pasos se marcan solos cuando ya están hechos (pasos.js).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { useEquipoEstacion } from '../congrega/estacion.jsx';
import { esNueva, pasosDe } from './pasos.js';
import '../congrega/congrega.css';

function usePasos(activo) {
  const { church, churchId, people, songs, myUid } = useStore();
  const equipo = useEquipoEstacion(activo ? churchId : null);
  const [hayAsistencia, setHay] = useState(false);
  useEffect(() => {
    if (!activo || !churchId) return;
    getDocs(query(collection(db, 'churches', churchId, 'asistencia'), limit(1))).then((s) => setHay(!s.empty)).catch(() => {});
  }, [activo, churchId]);
  return pasosDe({ church, people, songs, equipo, hayAsistencia, myUid });
}

/** Tarjeta del lobby: solo para el Administrador de una iglesia nueva, y hasta que termine o la oculte. */
export function PasosLobby() {
  const { can, church, churchId } = useStore();
  const clave = `pasos-ocultos:${churchId}`;
  const [oculta, setOculta] = useState(() => { try { return localStorage.getItem(clave) === '1'; } catch { return false; } });
  const mostrar = Boolean(can?.users) && esNueva(church) && !oculta;
  const pasos = usePasos(mostrar);
  const hechos = pasos.filter((p) => p.hecho).length;
  const sigue = pasos.find((p) => !p.hecho);
  if (!mostrar || !sigue) return null;
  return (
    <section className="card pasos-lobby">
      <Link to="/iglesia/primeros-pasos" className="grow">
        <strong>Primeros pasos: {hechos} de {pasos.length}</strong>
        <span className="uso-barra" aria-hidden="true"><span style={{ width: `${(hechos / pasos.length) * 100}%` }} /></span>
        <span className="muted small">Sigue: {sigue.titulo} ›</span>
      </Link>
      <button type="button" className="btn small ghost" aria-label="Ocultar los primeros pasos" onClick={() => { setOculta(true); try { localStorage.setItem(clave, '1'); } catch { /* sin espacio */ } }}>✕</button>
    </section>
  );
}

export default function PrimerosPasos() {
  const { mode, can, church } = useStore();
  const puede = mode === 'cloud' && Boolean(can?.users);
  const pasos = usePasos(puede);
  if (!puede) return <div className="page cg cg-stack"><Link to="/iglesia" className="back">← Volver</Link><div className="card muted">Esta guía es para el Administrador de la iglesia.</div></div>;
  const hechos = pasos.filter((p) => p.hecho).length;
  return (
    <div className="page cg cg-stack">
      <Link to="/iglesia" className="back">← Volver</Link>
      <h1>Primeros pasos</h1>
      <p className="muted">{hechos === pasos.length ? `${church?.name} ya está andando. No queda nada pendiente.` : `Lo que conviene hacer para echar a andar ${church?.name}. Se marcan solos a medida que avanzas (${hechos} de ${pasos.length}).`}</p>
      <ol className="pasos">
        {pasos.map((p, i) => (
          <li key={p.id}>
            <Link to={p.to} className={`card paso${p.hecho ? ' hecho' : ''}`}>
              <span className="paso-n" role="img" aria-label={p.hecho ? 'Hecho' : `Paso ${i + 1}`}>{p.hecho ? '✓' : i + 1}</span>
              <span className="grow"><strong>{p.titulo}</strong><span className="muted small">{p.texto}</span></span>
              <Icon name={p.icono} size="1.3em" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
