import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROLES, useStore } from '../lib/store.jsx';
import { marcarIglesiaCerrada, salirDeIglesia, useAuth } from '../lib/cloud.jsx';
import { cerrarSesion } from '../lib/acceso.js';
import ConfirmX from './ConfirmX.jsx';
import { APP_VERSION } from '../lib/version.js';
import { Avatar } from './Avatares.jsx';
import IglesiaLogo from './IglesiaLogo.jsx';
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

/** Arriba de Ajustes: foto, nombre, perfil y botón "Mi perfil". */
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
        {(cloud || personal) && <Link className="btn perfil-editar" to={to} state={state}>Mi perfil</Link>}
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
          <ConfirmX label={`Dejar la iglesia ${church?.name}`} className="fila fila-peligro" text={<span className="fila-doble">Dejar la iglesia<small>Tu teléfono sale del Directorio. Tu ficha la guarda la iglesia; pídele al Administrador que la borre si quieres</small></span>} armedText="¿Seguro? Toca de nuevo. Para volver necesitarás el código"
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

/** Cerrar la sesión de la cuenta y volver a la portada. Está en el lobby, en Mi perfil y en Ajustes. */
export function CerrarSesion() {
  const { mode } = useStore();
  const { setSession } = useAuth() || {};
  const navigate = useNavigate();
  if (mode !== 'cloud' && mode !== 'personal') return null;
  const salir = async () => {
    navigate('/');
    // Primero la cuenta: si se soltara antes la iglesia, a quien tiene una sola se le volvería a abrir.
    await cerrarSesion();
    setSession?.(null);
  };
  return (
    <Grupo>
      <Fila label={<><Icon name="logout" /> Cerrar sesión</>} className="fila-peligro" flecha={false} onClick={salir} />
    </Grupo>
  );
}

/** Abajo de Ajustes: sugerir mejoras, apoyo, cerrar sesión y versión. */
export function AjustesFinal() {
  return (
    <>
      <Grupo>
        <Fila label={<><Icon name="bulb" /> Sugerir mejoras</>} to="/sugerencias" />
        <Fila label={<><Icon name="heart" /> Apoyo</>} to="/apoyo" />
        <Fila label={<><Icon name="key" /> Privacidad y tus datos</>} to="/privacidad" />
      </Grupo>
      <CerrarSesion />
      <p className="muted small ajustes-version">
        Versión {APP_VERSION}
      </p>
    </>
  );
}
