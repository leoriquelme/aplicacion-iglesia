// App Asistencia: solo tomar asistencia por evento (antes eran las pestañas Asistencia y Estación de Congrega).
// Usa los mismos datos de Congrega (personas, familias, asistencia) y las mismas reglas de Firebase.
//   /asistencia            Hoy: servicios del día como botones (máximo 2)
//   /asistencia/marcar     pantalla completa para marcar (?ev=ID)
//   /asistencia/turnos     equipo de estación y turnos
//   /asistencia/eventos    revisar y corregir asistencias (Administrador / Administrativo)
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { CongregaProvider, useCongrega } from '../congrega/datos.jsx';
import Estacion from '../congrega/Estacion.jsx';
import EstacionInicio, { Turnos } from '../congrega/EstacionInicio.jsx';
import Eventos, { RevisarAsistencia } from '../congrega/Asistencia.jsx';
import { AvisosEstacion, estacion } from '../congrega/estacion.jsx';
import { useState } from 'react';
import LogoApp from '../components/LogoApp.jsx';
import '../congrega/congrega.css';

export default function AsistenciaApp() {
  const { mode, church } = useStore();
  if (mode !== 'cloud' || !church) {
    return <div className="card">Asistencia funciona con una iglesia abierta. <Link to="/iglesia">Entra a tu iglesia</Link> y vuelve aquí.</div>;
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
  if (!c.marca && (!mio || mio.estado === 'solicitud')) return <Bienvenida />;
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

/**
 * Primera pantalla para quien todavía no es del equipo: para qué sirve la app y un botón para ofrecerse.
 * La solicitud le llega al Coordinador de asistencia y siempre al Administrador (aviso en el lobby y en las apps).
 */
function Bienvenida() {
  const c = useCongrega();
  const mio = c.equipo.get(c.myUid);
  const [error, setError] = useState('');
  const pedido = mio?.estado === 'solicitud';
  const hacer = (fn) => fn().catch((e) => setError(`No se pudo: ${e.message}`));
  return (
    <div className="cg page">
      <div className="cg-stack asis-bienvenida">
        <section className="card cg-stack">
          <span className="asis-bienvenida-icono logo-cuadro"><LogoApp id="asistencia" /></span>
          <h1>Asistencia</h1>
          <p>Con esta app un pequeño equipo marca, desde el celular, quiénes llegaron a cada servicio. Así los pastores saben a quién extrañar y a quién dar la bienvenida.</p>
        </section>
        <section className="card cg-stack">
          <h2>Cómo funciona</h2>
          <ol className="asis-pasos">
            <li><strong>Te ofreces</strong> para un servicio (por ejemplo, el domingo).</li>
            <li><strong>El Coordinador aprueba</strong> tu turno.</li>
            <li><strong>Ese día marcas</strong> a quienes llegan y agregas a las visitas nuevas. Solo ves nombres y fotos, nunca teléfonos ni direcciones.</li>
          </ol>
        </section>
        {pedido ? (
          <section className="card cg-stack">
            <h2>✓ Tu solicitud está enviada</h2>
            <p className="muted">El Coordinador de asistencia o el Administrador la va a revisar. Cuando te acepten, aquí mismo vas a poder ofrecerte para un servicio.</p>
            <button type="button" className="btn ghost" onClick={() => hacer(() => estacion.quitar(c.churchId, c.myUid))}>Cancelar mi solicitud</button>
          </section>
        ) : (
          <button type="button" className="btn primary big" onClick={() => hacer(() => estacion.pedir(c.churchId, c.myUid, c.me?.name))}>Quiero ayudar a tomar asistencia</button>
        )}
        {error && <div className="cg-aviso" role="alert">{error}</div>}
      </div>
    </div>
  );
}
