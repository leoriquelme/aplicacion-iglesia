import { Link, Navigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { todayISO } from '../lib/dates.js';
import ResumenEquipos from '../components/MisEquipos.jsx';
import SongRanking from '../components/SongRanking.jsx';
import HistorialParticipacion from '../components/HistorialParticipacion.jsx';
import Icon from '../components/Icon.jsx';
import { FilaAbre, Grupo } from '../components/Comunicacion.jsx';

/**
 * Pestaña "Equipos" de Adora: equipos, top repertorio e historial.
 * Lo de pertenecer a la iglesia (hermanos, invitar, cambiar o salir) está en el lobby "Iglesia".
 */
export default function MiIglesia() {
  const { mode, songs, events, participations = [], can } = useStore();
  const today = todayISO();
  const proximos = events.filter((e) => e.date >= today).length;
  const pasados = events.filter((e) => !e.soloAsistencia && e.date < today).length;
  // Sin iglesia abierta: unirse o crear una se hace en el lobby.
  if (mode === 'personal') return <Navigate to="/iglesia" replace />;
  return (
    <div className="page">
      <h1>Equipos</h1>
      <div className="datos-grid">
        <Link className="card dato" to="/canciones"><strong>{songs.length}</strong><span>canciones</span></Link>
        <Link className="card dato" to="/eventos"><strong>{proximos}</strong><span>eventos próximos</span></Link>
        <div className="card dato"><strong>{pasados}</strong><span>eventos realizados</span></div>
      </div>

      <Grupo>
        {mode === 'cloud' && <FilaAbre label={<><Icon name="users" /> Equipos</>}><ResumenEquipos /></FilaAbre>}
        <FilaAbre label={<><Icon name="music" /> Top repertorio</>}><SongRanking songs={songs} events={events} /></FilaAbre>
        {can.events && mode === 'cloud' && (
          <FilaAbre label={<><Icon name="hand" /> Participación</>}><HistorialParticipacion participations={participations} events={events} /></FilaAbre>
        )}
      </Grupo>
    </div>
  );
}
