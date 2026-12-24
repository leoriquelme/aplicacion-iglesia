import { Navigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import ResumenEquipos from '../components/MisEquipos.jsx';
import SongRanking from '../components/SongRanking.jsx';
import HistorialParticipacion from '../components/HistorialParticipacion.jsx';
import Icon from '../components/Icon.jsx';
import { FilaAbre, Grupo } from '../components/Comunicacion.jsx';

/**
 * Pestaña "Equipos" de Adora: quién está en cada equipo, lo que más se canta e historial.
 * Lo de pertenecer a la iglesia (hermanos, invitar, cambiar o salir) está en el lobby "Iglesia".
 */
export default function MiIglesia() {
  const { mode, songs, events, participations = [], can } = useStore();
  // Sin iglesia abierta: unirse o crear una se hace en el lobby.
  if (mode === 'personal') return <Navigate to="/iglesia" replace />;
  return (
    <div className="page">
      <h1>Equipos</h1>
      {mode === 'cloud' && <ResumenEquipos />}
      <Grupo>
        <FilaAbre label={<><Icon name="music" /> Lo que más cantamos</>}><SongRanking songs={songs} events={events} /></FilaAbre>
        {can.events && mode === 'cloud' && (
          <FilaAbre label={<><Icon name="hand" /> Participación</>}><HistorialParticipacion participations={participations} events={events} /></FilaAbre>
        )}
      </Grupo>
    </div>
  );
}
