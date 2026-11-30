import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import { elegirApp } from './apps.js';
import { useEquipoEstacion } from './estacion.jsx';
import { entradaPermisos, permisosDe } from './permisos.js';
import './congrega.css';

// Como el selector de productos de Planning Center: un solo inicio de sesión y una tarjeta por app.
const APPS = [
  { id: 'adora', ruta: '/', nombre: 'Adora', icon: 'music', texto: 'Canciones, eventos, equipos y letras en vivo.' },
  { id: 'congrega', ruta: '/congrega', nombre: 'Congrega', icon: 'users', texto: 'Avisos, personas, familias y cumpleaños.', iglesia: true },
  { id: 'asistencia', ruta: '/asistencia', nombre: 'Asistencia', icon: 'hand', texto: 'Toma la asistencia de los servicios de hoy.', iglesia: true, equipo: true },
];

export default function Apps() {
  const { mode, church, churchId, myUid, role, misPerfiles = [], vistaComo } = useStore();
  const navigate = useNavigate();
  const conIglesia = mode === 'cloud' && Boolean(church);
  const equipo = useEquipoEstacion(conIglesia ? churchId : null);
  const mio = equipo.get(myUid)?.estado;
  const p = permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, mio === 'aceptado'));
  const delEquipo = p.marca || Boolean(mio);
  return (
    <div className="page cg cg-stack cg-hub">
      <h1 className="cg-titulo">¿Qué quieres usar?</h1>
      <p className="muted">Usas la misma cuenta en todas. Cambia cuando quieras tocando el nombre de arriba.</p>
      <div className="cg-apps">
        {APPS.map((a, i) => {
          const sinIglesia = a.iglesia && !conIglesia;
          const sinEquipo = !sinIglesia && a.equipo && !delEquipo;
          const bloqueada = sinIglesia || sinEquipo;
          return (
            <button key={a.id} type="button" className="card cg-app" data-app={a.id} style={{ '--i': i }} disabled={bloqueada} onClick={() => { elegirApp(a.id); navigate(a.ruta); }}>
              <span className="cg-app-icono"><Icon name={a.icon} size="1.6em" /></span>
              <span className="cg-quien"><span className="cg-nombre">{a.nombre}</span><span className="cg-meta">{sinIglesia ? 'Primero entra a tu iglesia.' : sinEquipo ? 'Solo para el equipo de asistencia.' : a.texto}</span></span>
              <Icon name="chevronRight" size="1.3em" className="cg-app-flecha" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
