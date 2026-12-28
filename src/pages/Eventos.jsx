import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { sortEvents, todayISO } from '../lib/dates.js';
import EventCard, { EventosEnLista } from '../components/EventCard.jsx';
import { MAX_FUTUROS, MESES_PASADOS, pasadosVisibles, proximosDeAdora } from '../lib/limitesEventos.js';

export default function Eventos() {
  const { events, songs, can } = useStore();
  const [showPast, setShowPast] = useState(false);
  const today = todayISO();
  const upcoming = sortEvents(proximosDeAdora(events, today));
  const past = sortEvents(pasadosVisibles(events), -1);
  const lleno = upcoming.length >= MAX_FUTUROS;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Eventos</h1>
        {can.events && !lleno && (
          <Link className="btn primary" to="/eventos/nuevo">+ Nuevo evento</Link>
        )}
      </div>
      {can.events && lleno && (
        <p className="card aviso">Máximo {MAX_FUTUROS} eventos próximos.</p>
      )}

      <h2>Próximos</h2>
      {upcoming.length === 0 ? (
        <p className="muted">No hay eventos próximos.</p>
      ) : (
        <>
          <EventCard event={upcoming[0]} songs={songs} />
          <EventosEnLista events={upcoming.slice(1)} songs={songs} />
        </>
      )}

      {past.length > 0 && (
        <>
          <button className="btn ghost carpeta-pasados" onClick={() => setShowPast(!showPast)} aria-expanded={showPast}>
            <Icon name="folder" /> {showPast ? '▾' : '▸'} Eventos pasados ({past.length})
          </button>
          {showPast && (
            <EventosEnLista events={past} songs={songs} />
          )}
        </>
      )}
    </div>
  );
}
