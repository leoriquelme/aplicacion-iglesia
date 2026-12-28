import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { CongregaProvider, useCongrega } from './datos.jsx';
import Inicio from './Inicio.jsx';
import Personas from './Personas.jsx';
import ImportarFotos from './ImportarFotos.jsx';
import ImportarPersonas from './ImportarPersonas.jsx';
import Ficha from './Ficha.jsx';
import Ajustes, { EditarVarias } from './Ajustes.jsx';
import MiPerfil from '../pages/MiPerfil.jsx';
import InicioHermano from './InicioHermano.jsx';
import Agenda from './Agenda.jsx';
import Equipos from './Equipos.jsx';
import Graficos, { ImprimirGraficos } from './Graficos.jsx';
import Oracion from './Oracion.jsx';
import Directorio from './Directorio.jsx';
import Familia from './Familia.jsx';
import { CorreoLista, EditarLista, Listas } from './Listas.jsx';
import { AvisosEstacion } from './estacion.jsx';
import './congrega.css';

/** Congrega: personas y asistencia de la iglesia abierta, con los mismos datos de Adora. */
export default function Congrega() {
  const { mode, church } = useStore();
  if (mode !== 'cloud' || !church) {
    return <div className="card">Mi iglesia funciona con una iglesia abierta. <Link to="/iglesia">Entra a tu iglesia</Link> y vuelve aquí.</div>;
  }
  return (
    <CongregaProvider>
      <Paginas />
    </CongregaProvider>
  );
}

function Paginas() {
  const c = useCongrega();
  const { search } = useLocation();
  const si = (ok, el) => (ok ? el : <Navigate to="/congrega" replace />);
  return (
    <div className="cg page">
      <AvisosEstacion />
      <Routes>
        <Route index element={c.verPersonas ? <Inicio /> : <InicioHermano />} />
        {/* La asistencia ahora es su propia app: los links viejos llevan allá. */}
        <Route path="asistencia" element={<Navigate to="/asistencia/eventos" replace />} />
        <Route path="asistencia/:eventId" element={<IrAEvento />} />
        <Route path="estacion" element={<Navigate to="/asistencia" replace />} />
        <Route path="estacion/marcar" element={<Navigate to={`/asistencia/marcar${search}`} replace />} />
        <Route path="personas" element={si(c.verPersonas, <Personas />)} />
        <Route path="personas/varias" element={si(c.isAdmin, <EditarVarias />)} />
        <Route path="personas/importar" element={<ImportarPersonas />} />
        <Route path="personas/fotos" element={<ImportarFotos />} />
        <Route path="personas/:key" element={<Ficha />} />
        <Route path="familias/:id" element={<Familia />} />
        <Route path="listas" element={si(c.verPrivado, <Listas />)} />
        <Route path="listas/:id" element={si(c.verPrivado, <EditarLista />)} />
        <Route path="listas/:id/correo" element={si(c.verPrivado, <CorreoLista />)} />
        {/* Mi ficha y Mi perfil ahora son una sola pantalla. */}
        <Route path="mificha" element={<Navigate to="/congrega/perfil" replace />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="equipos" element={<Equipos />} />
        <Route path="graficos" element={si(c.verGraficos, <Graficos />)} />
        <Route path="graficos/imprimir" element={si(c.verGraficos, <ImprimirGraficos />)} />
        <Route path="oracion" element={<Oracion />} />
        <Route path="directorio" element={<Directorio />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="perfil" element={<MiPerfil />} />
        <Route path="*" element={<Navigate to="/congrega" replace />} />
      </Routes>
    </div>
  );
}

function IrAEvento() {
  const { eventId } = useParams();
  return <Navigate to={`/asistencia/eventos/${eventId}`} replace />;
}
