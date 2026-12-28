import { Suspense, lazy, useEffect, useRef } from 'react';
import { APP_ETAPA, APP_NOMBRE } from './lib/marca.js';
import ErrorPantalla from './components/ErrorPantalla.jsx';
import LogoApp from './components/LogoApp.jsx';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { appElegida } from './congrega/apps.js';
import Inicio from './pages/Inicio.jsx';
import Canciones from './pages/Canciones.jsx';
import InicioPersonal from './pages/InicioPersonal.jsx';
import { SERVICIO_POR_DEFECTO, servicioPorCrear } from './lib/servicio.js';
import { useStore } from './lib/store.jsx';
import Icon from './components/Icon.jsx';
import { enVivoActivo } from './lib/envivo.js';
import BotonBuscar from './components/BotonBuscar.jsx';
import BarraApps from './components/BarraApps.jsx';
import IglesiaLogo from './components/IglesiaLogo.jsx';
import { useEquipoEstacion } from './congrega/estacion.jsx';
import { entradaPermisos, permisosDe, pestanasAsistencia, pestanasCongrega } from './congrega/permisos.js';
import { BarraVistaComo } from './components/VistaComo.jsx';
import AvisoPlan from './components/AvisoPlan.jsx';
import { SincronizarMusica } from './lib/musicaPublica.jsx';

// Para que la app abra rápido (aunque haya poca señal), al abrir solo se baja lo de la primera
// pantalla. Las demás páginas se bajan solas un momento después, sin que se note.
const cargarCancion = () => import('./pages/Cancion.jsx');
const cargarEditarCancion = () => import('./pages/EditarCancion.jsx');
const cargarEventos = () => import('./pages/Eventos.jsx');
const cargarEvento = () => import('./pages/Evento.jsx');
const cargarAjustes = () => import('./pages/Ajustes.jsx');
const cargarPresentacion = () => import('./pages/Presentacion.jsx');
const cargarBiblioteca = () => import('./pages/Biblioteca.jsx');
const cargarApoyo = () => import('./pages/Apoyo.jsx');
const cargarMiIglesia = () => import('./pages/MiIglesia.jsx');
const cargarMiembros = () => import('./pages/Miembros.jsx');
const cargarSugerencias = () => import('./pages/Sugerencias.jsx');
const cargarImprimir = () => import('./pages/Imprimir.jsx');
const cargarImprimirCancion = () => import('./pages/ImprimirCancion.jsx');
const cargarImportar = () => import('./pages/Importar.jsx');
const cargarMiPerfil = () => import('./pages/MiPerfil.jsx');
const cargarCongrega = () => import('./congrega/Congrega.jsx');
const cargarLobby = () => import('./iglesia/Lobby.jsx');
const cargarAsistencia = () => import('./asistencia/AsistenciaApp.jsx');
const cargarMusica = () => import('./pages/Musica.jsx');
const cargarBuscar = () => import('./pages/Buscar.jsx');
const cargarAfiche = () => import('./pages/Afiche.jsx');
const cargarProximasCanciones = () => import('./pages/ProximasCanciones.jsx');
const Congrega = lazy(cargarCongrega);
const Lobby = lazy(cargarLobby);
const Visitas = lazy(() => import('./iglesia/Visitas.jsx'));
const Plan = lazy(() => import('./iglesia/Plan.jsx'));
const Respaldo = lazy(() => import('./iglesia/Respaldo.jsx'));
const PrimerosPasos = lazy(() => import('./iglesia/PrimerosPasos.jsx'));
const AsistenciaApp = lazy(cargarAsistencia);
const Musica = lazy(cargarMusica);
const Afiche = lazy(cargarAfiche);
const Buscar = lazy(cargarBuscar);
const ProximasCanciones = lazy(cargarProximasCanciones);
const Cancion = lazy(cargarCancion);
const EditarCancion = lazy(cargarEditarCancion);
const Eventos = lazy(cargarEventos);
const Evento = lazy(cargarEvento);
const Ajustes = lazy(cargarAjustes);
const Presentacion = lazy(cargarPresentacion);
const Biblioteca = lazy(cargarBiblioteca);
const Apoyo = lazy(cargarApoyo);
const MiIglesia = lazy(cargarMiIglesia);
const Miembros = lazy(cargarMiembros);
const Sugerencias = lazy(cargarSugerencias);
const Imprimir = lazy(cargarImprimir);
const ImprimirCancion = lazy(cargarImprimirCancion);
const Importar = lazy(cargarImportar);
const MiPerfil = lazy(cargarMiPerfil);
const TODAS = [cargarCancion, cargarEditarCancion, cargarEventos, cargarEvento, cargarAjustes, cargarPresentacion, cargarBiblioteca, cargarApoyo, cargarMiIglesia, cargarMiembros, cargarSugerencias, cargarImprimir, cargarImprimirCancion, cargarImportar, cargarMiPerfil, cargarCongrega, cargarLobby, cargarAsistencia, cargarMusica, cargarAfiche, cargarBuscar, cargarProximasCanciones];

/** Baja las demás páginas cuando el teléfono está libre, así después cambian al instante y sirven sin internet. */
function usePrecargarPaginas() {
  useEffect(() => {
    const precargar = () => TODAS.forEach((f) => f().catch(() => {}));
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(precargar, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(precargar, 1500);
    return () => clearTimeout(t);
  }, []);
}

const TABS = [
  { to: '/', label: 'Inicio', icon: 'home', end: true },
  { to: '/canciones', label: 'Canciones', icon: 'music' },
  { to: '/eventos', label: 'Eventos', icon: 'calendar' },
  { to: '/mi-iglesia', label: 'Banda', icon: 'users' },
  { to: '/ajustes', label: 'Ajustes', icon: 'settings' },
];
// Congrega usa el mismo menú de Adora (arriba en computador, abajo en el teléfono).
// Cada perfil ve solo sus pestañas (permisos.js → pestanasCongrega).
const TABS_CONGREGA = [
  { id: 'inicio', to: '/congrega', label: 'Inicio', icon: 'home', end: true },
  { id: 'personas', to: '/congrega/personas', label: 'Personas', icon: 'users' },
  { id: 'equipos', to: '/congrega/equipos', label: 'Equipos', icon: 'hand' },
  { id: 'graficos', to: '/congrega/graficos', label: 'Gráficos', icon: 'chart' },
  { id: 'hermanos', to: '/congrega/directorio', label: 'Hermanos', icon: 'users' },
  { id: 'agenda', to: '/congrega/agenda', label: 'Agenda', icon: 'calendar' },
  { id: 'oracion', to: '/congrega/oracion', label: 'Oración', icon: 'pray' },
  { id: 'perfil', to: '/congrega/perfil', label: 'Mi perfil', icon: 'user' },
  { id: 'ajustes', to: '/congrega/ajustes', label: 'Ajustes', icon: 'settings' },
];
// App Asistencia: solo tomar asistencia (permisos.js → pestanasAsistencia).
const TABS_ASISTENCIA = [
  { id: 'hoy', to: '/asistencia', label: 'Hoy', icon: 'hand', end: true },
  { id: 'turnos', to: '/asistencia/turnos', label: 'Turnos', icon: 'users' },
  { id: 'eventos', to: '/asistencia/eventos', label: 'Eventos', icon: 'calendar' },
];

export default function App() {
  const { pathname, state } = useLocation();
  // Páginas abiertas desde Ajustes (ej. la página de la iglesia): la pestaña Ajustes sigue marcada.
  const desdeAjustes = state?.from === 'ajustes';
  // Presentación y Estación de asistencia usan la pantalla completa, sin barra ni menú.
  const presenting = pathname.startsWith('/presentar') || pathname.startsWith('/asistencia/marcar');
  const { mode, church, me, live, myUid, role, events = [], eventsReady = true, saveEvent, can, churchId, misPerfiles = [], vistaComo } = useStore();
  const equipoEstacion = useEquipoEstacion(mode === 'cloud' && (pathname.startsWith('/congrega') || pathname.startsWith('/asistencia')) ? churchId : null);
  const miEquipo = vistaComo ? (vistaComo.enEquipo ? 'aceptado' : undefined) : equipoEstacion.get(myUid)?.estado;
  const permisos = permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, equipoEstacion.get(myUid)?.estado === 'aceptado'));
  const pestanas = pestanasCongrega(permisos);
  const pestanasAsis = pestanasAsistencia(permisos, miEquipo);
  const liveEvent = enVivoActivo(live) ? events.find((e) => e.id === live.eventId) : null;
  const personal = mode === 'personal';
  usePrecargarPaginas();
  // Asegura que la iglesia tenga el servicio de esta semana, en su día y hora, aunque se abra desde Adora o Mi iglesia.
  // En la nube espera a conocer el día que eligió la iglesia. La pausa deja llegar juntos el horario y los eventos al cambiarlo.
  const servicioCreado = useRef('');
  const servicio = mode === 'cloud' ? church?.servicio : SERVICIO_POR_DEFECTO;
  const { dia, hora } = servicio || {};
  useEffect(() => {
    if (!eventsReady || mode === 'personal' || !can?.events || !hora) return undefined;
    const t = setTimeout(() => {
      const nuevo = servicioPorCrear(events, { dia, hora });
      if (!nuevo || servicioCreado.current === nuevo.id) return;
      servicioCreado.current = nuevo.id;
      saveEvent(nuevo);
    }, 1000);
    return () => clearTimeout(t);
  }, [eventsReady, mode, can?.events, events, saveEvent, dia, hora]);
  // Lobby "Iglesia": la primera vez se llega ahí para elegir app; después se abre la última elegida.
  const navigate = useNavigate();
  const yaElegido = useRef(false);
  useEffect(() => {
    if (yaElegido.current || mode !== 'cloud' || !church) return;
    yaElegido.current = true;
    if (pathname !== '/') return;
    const app = appElegida();
    if (!app) navigate('/iglesia', { replace: true });
    else if (app === 'congrega') navigate('/congrega', { replace: true });
    else if (app === 'asistencia') navigate('/asistencia', { replace: true });
  }, [mode, church, pathname, navigate]);
  const enAsistencia = pathname.startsWith('/asistencia');
  const enCongrega = pathname.startsWith('/congrega') || enAsistencia;
  // Mi perfil abierto desde el lobby sigue siendo parte del lobby. El buscador es de todas las apps: también va con el lobby.
  const enApps = pathname === '/iglesia' || pathname.startsWith('/iglesia/') || pathname === '/buscar' || state?.from === 'lobby';
  // Nombre de la pestaña del navegador: la app en la que estás.
  const appActual = enAsistencia ? 'Asistencia' : enCongrega ? 'Mi iglesia' : enApps ? (church?.name || 'Iglesia') : 'Adora';
  useEffect(() => { document.title = appActual === APP_NOMBRE ? `${APP_NOMBRE} (${APP_ETAPA})` : `${appActual} · ${APP_NOMBRE}`; }, [appActual]);
  // Color de la barra de arriba (diseno.css → data-app). El teléfono pinta su propia barra con el mismo color.
  const appId = enAsistencia ? 'asistencia' : enCongrega ? 'congrega' : enApps ? 'iglesia' : 'adora';
  useEffect(() => {
    const color = getComputedStyle(document.querySelector('.app')).getPropertyValue('--app').trim();
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [appId]);
  // Sin iglesia abierta: solo Inicio, Canciones y Ajustes de Adora (a la iglesia se entra desde el lobby o con un link).
  const tabs = enAsistencia ? TABS_ASISTENCIA.filter((t) => pestanasAsis.includes(t.id))
    : enCongrega ? TABS_CONGREGA.filter((t) => pestanas.includes(t.id))
    : personal ? TABS.filter((t) => ['/', '/canciones', '/ajustes'].includes(t.to)) : TABS;

  return (
    <div className="app" data-app={appId}>
      {!presenting && (
        <header className="topbar">
          <div className="topbar-fila">
            <Link className="brand" to="/iglesia" title="Volver a la iglesia" aria-label="Volver a la iglesia"><span className="brand-mark logo-cuadro" aria-hidden="true"><LogoApp id="iglesia" /></span><span className="brand-name">{APP_NOMBRE}</span><span className="beta-pill">{APP_ETAPA}</span></Link>
            <BarraApps actual={appId} conIglesia={mode === 'cloud' && Boolean(church)} />
            {pathname !== '/buscar' && <BotonBuscar />}
            {personal && <div className="church-chip" title={me?.name}><Icon name="user" /> {me?.name}</div>}
            {mode === 'cloud' && church && (
              <div className="church-chip" title={`${me?.name} en ${church.name}`}><IglesiaLogo className="logo-chip" /> {church.name}</div>
            )}
          </div>
          {!enApps && (!enCongrega || (mode === 'cloud' && church)) && <nav className="tabs">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) => `tab${(desdeAjustes && !enCongrega ? t.to === '/ajustes' : isActive) ? ' active' : ''}`}
              >
                <span className="tab-icon"><Icon name={t.icon} size="1.25em" /></span>
                <span>{t.label}</span>
              </NavLink>
            ))}
          </nav>}
        </header>
      )}
      {!presenting && <BarraVistaComo />}
      {!presenting && mode === 'cloud' && <AvisoPlan />}
      {mode === 'cloud' && can?.events && <SincronizarMusica />}
      {!presenting && liveEvent && (
        <div className="en-vivo-barra" role="status">
          <span className="en-vivo-dot" />
          {live.by === myUid ? (
            <>
              <span className="grow">Estás pasando la letra en vivo de <strong>{liveEvent.name}</strong></span>
              <Link className="btn small primary" to={`/presentar/evento/${liveEvent.id}?envivo=1`}>Volver</Link>
            </>
          ) : (
            <>
              <span className="grow"><strong>{live.byName || 'El director'}</strong> está pasando la letra de {liveEvent.name}</span>
              <Link className="btn small primary" to={`/presentar/evento/${liveEvent.id}?seguir=1`}><Icon name="play" /> Seguir en vivo</Link>
            </>
          )}
        </div>
      )}
      <main key={presenting ? 'presenting' : pathname} className={presenting ? '' : 'content'}>
        <ErrorPantalla>
        <Suspense fallback={<div className="cargando-pagina">Cargando…</div>}>
        <Routes>
          <Route path="/" element={personal ? <InicioPersonal /> : <Inicio />} />
          <Route path="/canciones" element={<Canciones />} />
          <Route path="/canciones/nueva" element={<EditarCancion />} />
          <Route path="/canciones/importar" element={<Importar />} />
          <Route path="/canciones/biblioteca" element={<Biblioteca />} />
          <Route path="/canciones/:id" element={<Cancion />} />
          <Route path="/canciones/:id/editar" element={<EditarCancion />} />
          <Route path="/eventos" element={<Eventos />} />
          <Route path="/eventos/:id" element={<Evento />} />
          <Route path="/mi-iglesia" element={<MiIglesia />} />
          <Route path="/mi-iglesia/miembros" element={<Miembros />} />
          <Route path="/sugerencias" element={<Sugerencias />} />
          <Route path="/ajustes" element={<Ajustes />} />
          <Route path="/ajustes/perfil" element={<MiPerfil />} />
          <Route path="/apoyo" element={<Apoyo />} />
          <Route path="/presentar/:tipo/:id" element={<Presentacion />} />
          <Route path="/imprimir/evento/:id" element={<Imprimir />} />
          <Route path="/imprimir/cancion/:id" element={<ImprimirCancion />} />
          <Route path="/imprimir/afiche/:tipo" element={<Afiche />} />
          <Route path="/proximas-canciones" element={<ProximasCanciones />} />
          <Route path="/musica" element={<Musica />} />
          <Route path="/buscar" element={<Buscar />} />
          <Route path="/iglesia" element={<Lobby />} />
          <Route path="/iglesia/accesos" element={<Miembros />} />
          <Route path="/iglesia/visitas" element={<Visitas />} />
          <Route path="/iglesia/plan" element={<Plan />} />
          <Route path="/iglesia/respaldo" element={<Respaldo />} />
          <Route path="/iglesia/primeros-pasos" element={<PrimerosPasos />} />
          <Route path="/apps" element={<Navigate to="/iglesia" replace />} />
          <Route path="/congrega/*" element={<Congrega />} />
          <Route path="/asistencia/*" element={<AsistenciaApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
        </ErrorPantalla>
      </main>
    </div>
  );
}
