import { Navigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { esBanda } from '../lib/participacion.js';
import ResumenEquipos from '../components/MisEquipos.jsx';
import SongRanking from '../components/SongRanking.jsx';
import HistorialParticipacion from '../components/HistorialParticipacion.jsx';
import Icon from '../components/Icon.jsx';
import { Fila, FilaAbre, Grupo } from '../components/Comunicacion.jsx';

/**
 * Pestaña "Banda" de Adora: quién toca, canta o ve sonido y proyección, lo que más se canta e historial.
 * Los demás equipos (bienvenida, niños, diáconos…) están en Mi iglesia → Equipos.
 * Lo de pertenecer a la iglesia (hermanos, invitar, cambiar o salir) está en el lobby "Iglesia".
 */
export default function MiIglesia() {
  const { mode, songs, events, people = [], participations = [], can } = useStore();
  // Sin iglesia abierta: unirse o crear una se hace en el lobby.
  if (mode === 'personal') return <Navigate to="/iglesia" replace />;
  return (
    <div className="page">
      <h1>Banda</h1>
      {mode === 'cloud' && <ResumenEquipos ambito="banda" people={people} perfil="/ajustes/perfil" />}
      <Grupo>
        <FilaAbre label={<><Icon name="music" /> Lo que más cantamos</>}><SongRanking songs={songs} events={events} /></FilaAbre>
        {can.events && mode === 'cloud' && (
          <FilaAbre label={<><Icon name="hand" /> Participación</>}><HistorialParticipacion participations={participations.filter((p) => esBanda(p.role))} events={events} /></FilaAbre>
        )}
        {mode === 'cloud' && <Fila label={<><Icon name="users" /> Los demás equipos</>} valor="En Mi iglesia" to="/congrega/equipos" />}
      </Grupo>
    </div>
  );
}
