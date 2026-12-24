// Un solo buscador para personas, canciones y eventos (la lupa de la barra de arriba).
// Qué encuentra cada uno lo decide lib/buscador.js, con los mismos permisos de las demás pantallas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useNavigationType } from 'react-router-dom';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import { useDirectorio } from '../lib/directorio.jsx';
import { limpio } from '../lib/buscar.js';
import { MINIMO, buscarCanciones, buscarEventos, buscarPersonas, ordenarGrupos, personasVisibles } from '../lib/buscador.js';
import { entradaPermisos, permisosDe } from '../congrega/permisos.js';
import { Avatar } from '../components/Avatares.jsx';
import Icon from '../components/Icon.jsx';
import Tapa from '../components/Tapa.jsx';
import '../congrega/congrega.css';

const POR_GRUPO = 5; // en "Todo"; al elegir un grupo se ven todos
const GRUPOS = {
  persona: { titulo: 'Personas', app: 'congrega' },
  cancion: { titulo: 'Canciones', app: 'adora' },
  evento: { titulo: 'Eventos', app: 'iglesia' },
};
// Al volver atrás desde un resultado, la búsqueda sigue como estaba.
let ultima = { q: '', grupo: '' };

/**
 * Datos privados de las personas, solo los que las reglas le dejan leer a quien busca.
 * listo = ya se sabe quién está inactivo (antes no se muestra a nadie, para no confundir).
 */
function useDatosPersonas(churchId, { verPersonas, verPrivado }) {
  const [d, setD] = useState({});
  useEffect(() => {
    setD({});
    if (!churchId) return undefined;
    const col = (nombre) => onSnapshot(collection(db, 'churches', churchId, nombre),
      (s) => setD((v) => ({ ...v, [nombre]: new Map(s.docs.map((x) => [x.id, x.data()])) })),
      () => setD((v) => ({ ...v, [nombre]: new Map() })));
    const cortar = [col('families')];
    if (verPersonas) cortar.push(col('clasificacionPersonas'));
    if (verPrivado) cortar.push(col('estadoPersonas'));
    else if (verPersonas) {
      cortar.push(onSnapshot(doc(db, 'churches', churchId, 'listaAsistencia', 'inactivos'),
        (s) => setD((v) => ({ ...v, inactivos: new Set(s.data()?.claves || []) })),
        () => setD((v) => ({ ...v, inactivos: new Set() }))));
    }
    return () => cortar.forEach((f) => f());
  }, [churchId, verPersonas, verPrivado]);
  const listo = !verPersonas || Boolean(d.clasificacionPersonas && (verPrivado ? d.estadoPersonas : d.inactivos));
  return { familias: d.families, tipos: d.clasificacionPersonas, estados: d.estadoPersonas, inactivos: d.inactivos, listo };
}

function Resultado({ r }) {
  return (
    <Link className="cg-item" to={r.to} role="listitem">
      {r.clase === 'persona' && <Avatar name={r.titulo} personKey={r.id} photo={r.persona.photo || ''} size="md" />}
      {r.clase === 'cancion' && <Tapa song={r.song} />}
      {r.clase === 'evento' && <span className="buscar-icono" data-app="iglesia"><Icon name="calendar" size="1.4em" /></span>}
      <span className="cg-quien">
        <span className="cg-nombre">{r.titulo}</span>
        {r.detalle && <span className="cg-meta">{r.detalle}</span>}
      </span>
      <span className={`buscar-chip${r.persona?.inactivo ? ' apagado' : ''}`} data-app={GRUPOS[r.clase].app}>{r.etiqueta}</span>
    </Link>
  );
}

export default function Buscar() {
  const { mode, church, churchId, myUid, role, misPerfiles, vistaComo, people = [], songs = [], events = [] } = useStore();
  const conIglesia = mode === 'cloud' && Boolean(church);
  const conEventos = mode !== 'personal';
  const { verPersonas, verPrivado, asisAdmin } = permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, false));
  const id = conIglesia ? churchId : null;
  const { familias, tipos, estados, inactivos, listo } = useDatosPersonas(id, { verPersonas, verPrivado });
  const directorio = useDirectorio(id);
  const navigate = useNavigate();
  const volvio = useNavigationType() === 'POP';
  const [q, setQ] = useState(volvio ? ultima.q : '');
  const [grupo, setGrupo] = useState(volvio ? ultima.grupo : '');
  useEffect(() => { ultima = { q, grupo }; }, [q, grupo]);
  const campo = useRef(null);
  useEffect(() => { if (!volvio || !ultima.q) campo.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const busca = limpio(q).length >= MINIMO;
  const personas = useMemo(() => (conIglesia && listo ? personasVisibles(people, { verPersonas, verPrivado, estados, tipos, inactivos, directorio }) : []),
    [conIglesia, listo, people, verPersonas, verPrivado, estados, tipos, inactivos, directorio]);
  const grupos = useMemo(() => (busca ? ordenarGrupos([
    { id: 'persona', filas: buscarPersonas(personas, q, { familias, verPersonas, myUid }) },
    { id: 'cancion', filas: buscarCanciones(songs, q) },
    { id: 'evento', filas: conEventos ? buscarEventos(events, q, { asisAdmin }) : [] },
  ]) : []), [busca, q, personas, familias, verPersonas, myUid, songs, events, conEventos, asisAdmin]);
  const total = grupos.reduce((n, g) => n + g.filas.length, 0);
  // Si al seguir escribiendo el grupo elegido queda sin resultados, se vuelve a ver todo.
  const elegido = grupos.find((g) => g.id === grupo);
  const visibles = elegido ? [elegido] : grupos;
  const cerrar = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/iglesia'));

  return (
    <div className="page cg cg-stack buscar">
      <h1 className="sr-only">Buscar</h1>
      <form className="buscar-fila" role="search" onSubmit={(e) => { e.preventDefault(); campo.current?.blur(); }}>
        <input ref={campo} className="search" type="search" enterKeyHint="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={conIglesia ? 'Persona, canción o evento…' : 'Buscar una canción…'} aria-label="Buscar en toda la app" />
        <button type="button" className="btn ghost" onClick={cerrar}>Cerrar</button>
      </form>

      {!busca && (
        <p className="muted buscar-ayuda">
          {conIglesia ? 'Escribe un nombre, una familia, el título o la letra de una canción, o una fecha como “27 de diciembre”.' : 'Escribe el título, el autor o una parte de la letra.'}
        </p>
      )}
      {grupos.length > 1 && (
        <div className="cg-tags" role="group" aria-label="Qué mostrar">
          <button type="button" className="cg-tag" aria-pressed={!elegido} onClick={() => setGrupo('')}>Todo</button>
          {grupos.map((g) => <button key={g.id} type="button" className="cg-tag" aria-pressed={elegido === g} onClick={() => setGrupo(g.id)}>{GRUPOS[g.id].titulo} {g.filas.length}</button>)}
        </div>
      )}
      <p className="sr-only" role="status">{busca ? `${total} ${total === 1 ? 'resultado' : 'resultados'}` : ''}</p>
      {total > 0 && (
        <div className="card cg-lista" role="list">
          {visibles.flatMap((g) => {
            const filas = elegido ? g.filas : g.filas.slice(0, POR_GRUPO);
            return [
              ...filas.map((r) => <Resultado key={`${g.id}-${r.id}`} r={r} />),
              filas.length < g.filas.length && (
                <div key={`${g.id}-mas`} role="listitem">
                  <button type="button" className="cg-item buscar-mas" onClick={() => { setGrupo(g.id); window.scrollTo(0, 0); }}>Ver los {g.filas.length} resultados en {GRUPOS[g.id].titulo} <Icon name="chevronRight" /></button>
                </div>
              ),
            ];
          })}
        </div>
      )}
      {busca && !total && <div className="card muted">{conIglesia && !listo ? 'Buscando…' : `No encontramos nada con “${q.trim()}”.`}</div>}
      {busca && mode !== 'local' && !grupos.some((g) => g.id === 'cancion') && (
        <Link className="btn buscar-comunidad" to={`/canciones/biblioteca?q=${encodeURIComponent(q.trim())}`}>
          <Icon name="globe" /> Buscar la canción “{q.trim()}” en la comunidad
        </Link>
      )}
    </div>
  );
}
