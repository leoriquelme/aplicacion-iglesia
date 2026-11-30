// App Asistencia: solo tomar asistencia por evento (antes eran las pestañas Asistencia y Estación de Congrega).
// Usa los mismos datos de Congrega (personas, familias, asistencia) y las mismas reglas de Firebase.
//   /asistencia            Hoy: servicios del día como botones (máximo 2)
//   /asistencia/marcar     pantalla completa para marcar (?ev=ID)
//   /asistencia/turnos     equipo de estación y turnos
//   /asistencia/eventos    revisar y corregir asistencias (Administrador / Administrativo)
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { CongregaProvider, useCongrega } from '../congrega/datos.jsx';
import Estacion from '../congrega/Estacion.jsx';
import EstacionInicio, { Turnos } from '../congrega/EstacionInicio.jsx';
import Eventos, { RevisarAsistencia } from '../congrega/Asistencia.jsx';
import { AvisosEstacion } from '../congrega/estacion.jsx';
import '../congrega/congrega.css';

export default function AsistenciaApp() {
  const { mode, church } = useStore();
  if (mode !== 'cloud' || !church) {
    return <div className="card">Asistencia funciona con una iglesia abierta. Entra a tu iglesia desde <strong>Ajustes</strong> de Adora y vuelve aquí.</div>;
  }
  return (
    <CongregaProvider>
      <Paginas />
    </CongregaProvider>
  );
}

function Paginas() {
  const c = useCongrega();
  const { pathname } = useLocation();
  const mio = c.equipo.get(c.myUid);
  const si = (ok, el) => (ok ? el : <Navigate to="/asistencia" replace />);
  if (pathname.startsWith('/asistencia/marcar')) {
    return <div className="cg"><Routes><Route path="marcar" element={<Estacion />} /></Routes></div>;
  }
  if (!c.marca && !mio) {
    return (
      <div className="cg page">
        <div className="card cg-stack">
          <h1>Asistencia</h1>
          <p>Aquí se toma la asistencia de los servicios. Es para el equipo de asistencia: pide al Administrador que te invite.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="cg page">
      <AvisosEstacion />
      <Routes>
        <Route index element={<EstacionInicio />} />
        <Route path="turnos" element={si(c.asisAdmin || mio?.estado === 'aceptado', <Turnos />)} />
        <Route path="eventos" element={si(c.asisAdmin, <Eventos />)} />
        <Route path="eventos/:eventId" element={si(c.asisAdmin, <RevisarAsistencia />)} />
        <Route path="*" element={<Navigate to="/asistencia" replace />} />
      </Routes>
    </div>
  );
}
