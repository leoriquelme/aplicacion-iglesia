// Equipos de la iglesia que no son la banda (bienvenida, niños, diáconos…): quién sirve en cada uno
// y anotarse en los próximos servicios. La banda (instrumentos, voces, sonido y proyección) está en Adora.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { esBanda, inscritosPorGrupo } from '../lib/participacion.js';
import { formatLong, relativeDay, sortEvents, todayISO } from '../lib/dates.js';
import { proximosDeAdora } from '../lib/limitesEventos.js';
import Avatares from '../components/Avatares.jsx';
import FechaCuadro from '../components/FechaCuadro.jsx';
import HistorialParticipacion from '../components/HistorialParticipacion.jsx';
import Icon from '../components/Icon.jsx';
import ResumenEquipos from '../components/MisEquipos.jsx';
import Participacion from '../components/Participacion.jsx';
import { FilaAbre, Grupo } from '../components/Comunicacion.jsx';
import { activo, useCongrega } from './datos.jsx';

const MAX_EVENTOS = 4;

export default function Equipos() {
  const { people, events = [], participations = [], can } = useCongrega();
  const hoy = todayISO();
  const activos = people.filter(activo);
  const banda = activos.filter((p) => (p.teams || []).some(esBanda));
  const proximos = sortEvents(proximosDeAdora(events, hoy)).slice(0, MAX_EVENTOS);
  const [elegido, setElegido] = useState(null);
  const abierto = elegido || proximos[0]?.id; // parte abierto el que viene
  return (
    <div className="cg-stack">
      <div className="page-head"><div><h1>Equipos</h1><p className="muted">Quién sirve en la iglesia, además de la banda</p></div></div>
      <ResumenEquipos ambito="equipos" people={activos} perfil="/congrega/perfil" />
      <Link to="/mi-iglesia" className="card bloque-musica">
        <span className="bloque-musica-icono" aria-hidden="true"><Icon name="music" size="1.6rem" /></span>
        <span className="grow"><strong>Banda</strong><span className="muted small">{banda.length} {banda.length === 1 ? 'persona' : 'personas'} · se ve en Adora</span></span>
        <span className="fila-flecha" aria-hidden="true">›</span>
      </Link>
      {proximos.length > 0 && <h2 className="bloque-titulo">Próximos servicios</h2>}
      {proximos.map((e) => (e.id === abierto
        ? <Participacion key={e.id} event={e} ambito="equipos" titulo={e.name} detalle={[relativeDay(e.date), formatLong(e.date), e.time].filter(Boolean).join(' · ')} />
        : <OtroServicio key={e.id} event={e} participations={participations} onAbrir={() => setElegido(e.id)} />))}
      {can.events && (
        <Grupo>
          <FilaAbre label={<><Icon name="hand" /> Participación</>}><HistorialParticipacion participations={participations.filter((p) => !esBanda(p.role))} events={events} /></FilaAbre>
        </Grupo>
      )}
    </div>
  );
}

function OtroServicio({ event, participations, onAbrir }) {
  const inscritos = inscritosPorGrupo(participations, event.id, 'equipos').flatMap((g) => g.personas);
  return (
    <button type="button" className="card evento-fila equipos-servicio" onClick={onAbrir} aria-expanded="false">
      <FechaCuadro date={event.date} />
      <span className="grow">
        <strong>{event.name}</strong>
        <span className="muted small">{[relativeDay(event.date), event.time].filter(Boolean).join(' · ')}</span>
      </span>
      <Avatares people={inscritos} max={4} size="sm" />
      <span className="fila-flecha" aria-hidden="true">›</span>
    </button>
  );
}
