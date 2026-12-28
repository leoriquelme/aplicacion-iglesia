import { Link } from 'react-router-dom';
import { formatLong, relativeDay } from '../lib/dates.js';
import { eventLines } from '../lib/evento.js';
import { esBanda } from '../lib/participacion.js';
import { useStore } from '../lib/store.jsx';
import Avatares from './Avatares.jsx';
import FechaCuadro from './FechaCuadro.jsx';
import Icon from './Icon.jsx';
import Programa from './Programa.jsx';

const MAX_LINEAS = 5;
const cuantas = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

/** El rol con que sirvo en un evento, o ''. */
function useMiRol(event) {
  const { me, participations = [] } = useStore();
  return (me && participations.find((p) => p.eventId === event.id && p.personKey === me.key)?.role) || '';
}

/**
 * El próximo evento, en grande: cuándo es, con quién sirvo y (si se pide) lo primero del programa.
 * Todo lleva al evento; Presentar queda a mano.
 */
export default function EventCard({ event, songs, conPrograma = true }) {
  const { mode, participations = [] } = useStore();
  const lines = eventLines(event, songs);
  const vol = participations.filter((p) => p.eventId === event.id && esBanda(p.role));
  const miRol = useMiRol(event);
  const rel = relativeDay(event.date);
  return (
    <article className="card evento-grande">
      <Link to={`/eventos/${event.id}`} className="evento-cabeza" aria-label={`${event.name}, ${formatLong(event.date)}`}>
        <FechaCuadro date={event.date} destacado />
        <span className="grow">
          <strong>{event.name}</strong>
          <span className="muted small">{[rel, event.time].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="fila-flecha" aria-hidden="true">›</span>
      </Link>
      {mode === 'cloud' && (
        <div className="evento-equipo">
          <Avatares people={vol} max={6} size="sm" />
          <span className="muted small">{miRol ? <>Sirves en <strong>{miRol}</strong></> : vol.length ? `${vol.length} de la banda` : 'Nadie de la banda aún'}</span>
        </div>
      )}
      {conPrograma && (lines.length ? <Programa event={event} lines={lines} max={MAX_LINEAS} /> : <p className="muted small">Todavía no tiene canciones.</p>)}
      {conPrograma && lines.length > 0 && (
        <div className="evento-pie">
          <Link to={`/eventos/${event.id}`}>{lines.length > MAX_LINEAS ? `Ver todo (${lines.length - MAX_LINEAS} más)` : 'Ver evento'}</Link>
          {lines.some((l) => l.song) && <Link className="btn primary small" to={`/presentar/evento/${event.id}`}><Icon name="play" /> Presentar</Link>}
        </div>
      )}
    </article>
  );
}

/** Los demás eventos: una sola hoja con una línea por evento. */
export function EventosEnLista({ events, songs }) {
  if (!events.length) return null;
  return <ul className="card eventos-lista">{events.map((e) => <li key={e.id}><FilaEvento event={e} songs={songs} /></li>)}</ul>;
}

function FilaEvento({ event, songs }) {
  const { participations = [] } = useStore();
  const vol = participations.filter((p) => p.eventId === event.id && esBanda(p.role));
  const miRol = useMiRol(event);
  const n = eventLines(event, songs).filter((l) => l.song).length;
  const detalle = [relativeDay(event.date) || event.time, miRol || (n ? cuantas(n, 'canción', 'canciones') : 'Sin canciones')];
  return (
    <Link to={`/eventos/${event.id}`} className="evento-fila">
      <FechaCuadro date={event.date} />
      <span className="grow">
        <strong>{event.name}</strong>
        <span className="muted small">{detalle.filter(Boolean).join(' · ')}</span>
      </span>
      {vol.length > 0 && <span className="evento-cuantos muted small" title={`${vol.length} de la banda`}><Icon name="users" /> {vol.length}</span>}
      <span className="fila-flecha" aria-hidden="true">›</span>
    </Link>
  );
}
