import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROLES, useStore } from '../lib/store.jsx';
import { guardarMiNacimiento, marcarIglesiaCerrada, salirDeIglesia, useAuth } from '../lib/cloud.jsx';
import { formatoNacimiento, nacimientoValido } from '../lib/cumpleanos.js';
import { cerrarSesion } from '../lib/acceso.js';
import ConfirmX from './ConfirmX.jsx';
import { APP_VERSION } from '../lib/version.js';
import { Avatar } from './Avatares.jsx';
import IglesiaLogo from './IglesiaLogo.jsx';
import ElegirFoto from './ElegirFoto.jsx';
import { EquiposPerfil } from './MisEquipos.jsx';
import Icon from './Icon.jsx';

/** Un grupo de filas, como en los ajustes del teléfono. */
export function Grupo({ titulo, children }) {
  return (
    <section className="grupo">
      {titulo && <h2 className="grupo-titulo">{titulo}</h2>}
      <div className="grupo-filas">{children}</div>
    </section>
  );
}

/** Una fila: nombre a la izquierda, valor a la derecha y flecha si lleva a otra parte. */
export function Fila({ label, valor, to, state, onClick, flecha = Boolean(to || onClick), className = '', children }) {
  const inner = (
    <>
      <span className="fila-label">{label}</span>
      {valor != null && <span className="fila-valor">{valor}</span>}
      {children}
      {flecha && <span className="fila-flecha" aria-hidden="true">›</span>}
    </>
  );
  if (to) return <Link to={to} state={state} className={`fila ${className}`}>{inner}</Link>;
  if (onClick) return <button type="button" className={`fila ${className}`} onClick={onClick}>{inner}</button>;
  return <div className={`fila ${className}`}>{inner}</div>;
}

/** Una fila que se abre hacia abajo para mostrar más (respaldo, instalar…). */
export function FilaAbre({ label, valor, children }) {
  return (
    <details className="fila-abre">
      <summary className="fila">
        <span className="fila-label">{label}</span>
        {valor != null && <span className="fila-valor">{valor}</span>}
        <span className="fila-flecha" aria-hidden="true">›</span>
      </summary>
      <div className="fila-detalle">{children}</div>
    </details>
  );
}

/** Arriba de Ajustes: foto, nombre, perfil y botón "Editar perfil". */
export function PerfilCard({ to = '/ajustes/perfil', state }) {
  const { mode, me, role, church, myUid } = useStore();
  const cloud = mode === 'cloud';
  const personal = mode === 'personal';
  const etiqueta = church?.ownerUid && church.ownerUid === myUid ? 'Dueño' : ROLES[role]?.label || 'Hermano';
  const nombre = cloud || personal ? me?.name : 'Mi equipo';
  return (
    <header className="perfil-resumen">
      <Avatar name={nombre || '?'} personKey={me?.key} size="xl" photo={me?.photo || ''} />
      <div className="perfil-resumen-datos">
        <h2 className="perfil-nombre">{nombre}</h2>
        {cloud && <span className={`role-pill role-${role}`}>{etiqueta}</span>}
        {(cloud || personal) && <Link className="btn perfil-editar" to={to} state={state}>Editar perfil</Link>}
      </div>
    </header>
  );
}

/** Debajo del perfil: la iglesia. Todo lo de la iglesia (hermanos, invitar, cambiar o salir) está en el lobby. */
export function IglesiaTarjeta() {
  const { mode, church } = useStore();
  const { profile } = useAuth() || {};
  const tieneIglesias = Object.keys(profile?.churches || {}).length > 0;
  if (mode !== 'cloud' && mode !== 'personal') return null;
  const cloud = mode === 'cloud';
  return (
    <section className="grupo">
      <h2 className="grupo-titulo">Iglesia</h2>
      <Link to="/iglesia" className="iglesia-tarjeta">
        {cloud && <IglesiaLogo className="logo-tarjeta" />}
        <span className="grow">
          <strong>{cloud ? church?.name : 'Tu iglesia'}</strong>
          <span className="muted">{cloud ? 'Hermanos, invitar, cambiar de iglesia y apps' : tieneIglesias ? 'Entrar, unirme o crear una' : 'Unirme o crear una'}</span>
        </span>
        <span className="fila-flecha" aria-hidden="true">›</span>
      </Link>
    </section>
  );
}

/** Pantalla "Editar perfil": foto, nombre, correo y mis equipos. */
export function EditarPerfil() {
  const { mode, me, role, updateMyName, setMyPhoto, church, myUid } = useStore();
  const etiqueta = church?.ownerUid && church.ownerUid === myUid ? 'Dueño' : ROLES[role]?.label || 'Hermano';
  const desde = useLocation().state?.from;
  const volver = desde === 'lobby' ? <Link to="/iglesia" className="back">← Volver</Link>
    : desde === 'congrega' ? <Link to="/congrega/ajustes" className="back">← Ajustes</Link>
    : <Link to="/ajustes" className="back">← Ajustes</Link>;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const cloud = mode === 'cloud';
  const { user, profile } = useAuth() || {};
  if (mode !== 'cloud' && mode !== 'personal') return <div className="page">{volver}</div>;

  const guardar = async () => {
    if (!name.trim()) return;
    try {
      await updateMyName(name);
      setEditing(false);
      setMsg('');
    } catch {
      setMsg('No se pudo guardar. Revisa tu conexión.');
    }
  };

  return (
    <div className="page ajustes">
      {volver}
      <header className="perfil-cabeza">
        <div className="perfil-foto">
          <Avatar name={me?.name || '?'} personKey={me?.key} size="xl" photo={me?.photo || ''} />
          {setMyPhoto && (
            <ElegirFoto className="perfil-camara" label="Cambiar foto" onFoto={setMyPhoto}>
              <Icon name="camera" />
            </ElegirFoto>
          )}
        </div>
        <h1 className="perfil-nombre">{me?.name}</h1>
        {cloud && <span className={`role-pill role-${role}`}>{etiqueta}</span>}
        {me?.photo && setMyPhoto && <button className="btn ghost small" onClick={() => setMyPhoto(null)}>Quitar foto</button>}
      </header>

      <Grupo titulo="Perfil">
        {editing ? (
          <div className="fila">
            <input className="grow" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && guardar()} autoFocus aria-label="Tu nombre" />
            <button className="btn primary small" disabled={!name.trim()} onClick={guardar}>Guardar</button>
            <button className="btn ghost small" onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        ) : (
          <Fila label="Nombre" valor={me?.name} onClick={() => { setName(me?.name || ''); setEditing(true); }} />
        )}
        {msg && <p className="error small fila">{msg}</p>}
        {user?.email && <Fila label="Correo" valor={user.email} />}
        <Nacimiento fecha={profile?.birthDate || ''} />
        {cloud && <EquiposPerfil />}
      </Grupo>
    </div>
  );
}

/**
 * Fecha de nacimiento (opcional). Los hermanos de la iglesia solo ven el día y el mes:
 * en Inicio les sale el aviso 7 días antes y el mismo día, para que puedan saludar.
 */
function Nacimiento({ fecha }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState('');
  const [msg, setMsg] = useState('');
  const hoy = new Date();
  const max = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const guardar = async (f) => {
    try {
      await guardarMiNacimiento(f);
      setEditando(false);
      setMsg('');
    } catch {
      setMsg('No se pudo guardar. Revisa la fecha y tu conexión.');
    }
  };
  if (!editando) {
    return (
      <>
        <Fila label="Fecha de nacimiento" valor={fecha ? formatoNacimiento(fecha) : 'Agregar'} onClick={() => { setValor(fecha); setEditando(true); }} />
        {msg && <p className="error small fila">{msg}</p>}
      </>
    );
  }
  return (
    <div className="fila nacimiento-editar">
      <span className="fila-label">Fecha de nacimiento</span>
      <div className="nacimiento-campos">
        <input type="date" value={valor} min="1900-01-01" max={max} onChange={(e) => setValor(e.target.value)} aria-label="Fecha de nacimiento" autoFocus />
        <button className="btn primary small" disabled={!nacimientoValido(valor)} onClick={() => guardar(valor)}>Guardar</button>
        <button className="btn ghost small" onClick={() => { setEditando(false); setMsg(''); }}>Cancelar</button>
        {fecha && <button className="btn ghost small" onClick={() => guardar(null)}>Quitar</button>}
      </div>
      <p className="muted small">Los hermanos de tu iglesia verán solo el día y el mes, para saludarte en tu cumpleaños.</p>
      {msg && <p className="error small">{msg}</p>}
    </div>
  );
}

/**
 * En el lobby "Iglesia": salir de la iglesia (volver a mi vista personal,
 * sigo siendo parte) o dejarla del todo (hace falta el código para volver).
 */
export function SalirIglesia({ soloFilas = false }) {
  const { mode, churchId, church } = useStore();
  const { setSession: setS, user } = useAuth() || {};
  const navigate = useNavigate();
  const [msg, setMsg] = useState('');
  if (mode !== 'cloud') return null;
  const salir = () => { navigate('/iglesia'); setS?.(null); };
  const soyDueno = church?.ownerUid && church.ownerUid === user?.uid;
  const filas = (
    <>
        <Fila label={<><Icon name="church" /> <span className="fila-doble">Cerrar esta iglesia<small>Sigues siendo parte y puedes volver</small></span></>} onClick={() => { marcarIglesiaCerrada(true); salir(); }} flecha={false} />
        {!soyDueno && (
          <ConfirmX label={`Dejar la iglesia ${church?.name}`} className="fila fila-peligro" text={<span className="fila-doble">Dejar la iglesia<small>Ya no serás parte de {church?.name} en la app</small></span>} armedText="¿Seguro? Toca de nuevo. Para volver necesitarás el código"
            onConfirm={async () => {
              try { await salirDeIglesia(churchId); salir(); } catch (e) { setMsg(`No se pudo: ${e.message}`); }
            }} />
        )}
    </>
  );
  if (soloFilas) return <>{filas}{msg && <p className="error">{msg}</p>}</>;
  return (
    <>
      <Grupo>{filas}</Grupo>
      <p className="muted small">Si solo la cierras, vuelves a entrar cuando quieras desde aquí.</p>
      {msg && <p className="error">{msg}</p>}
    </>
  );
}

/** Abajo de Ajustes: sugerir mejoras, apoyo, cerrar sesión y versión. */
export function AjustesFinal() {
  const { mode } = useStore();
  const { setSession: setS } = useAuth() || {};
  const navigate = useNavigate();
  const setSession = (x) => { navigate('/'); setS?.(x); };
  const [msg, setMsg] = useState('');
  return (
    <>
      <Grupo>
        <Fila label={<><Icon name="bulb" /> Sugerir mejoras</>} to="/sugerencias" />
        <Fila label={<><Icon name="heart" /> Apoyo</>} to="/apoyo" />
      </Grupo>
      {(mode === 'cloud' || mode === 'personal') && (
        <Grupo>
          <Fila label="Cerrar sesión" className="fila-peligro" flecha={false} onClick={async () => { setSession?.(null); await cerrarSesion(); }} />
        </Grupo>
      )}
      {msg && <p className="error">{msg}</p>}
      <p className="muted small ajustes-version">
        Versión {APP_VERSION}
      </p>
    </>
  );
}
