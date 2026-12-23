import { Link, useLocation } from 'react-router-dom';
import { conCuenta, useStore } from '../lib/store.jsx';
import { CongregaProvider } from '../congrega/datos.jsx';
import { useEquipoEstacion } from '../congrega/estacion.jsx';
import { nombrePerfil, ordenRol, rolesVisibles } from '../congrega/permisos.js';
import { PerfilesAcceso } from '../congrega/Ajustes.jsx';
import '../congrega/congrega.css';
import { Avatar } from '../components/Avatares.jsx';
import Icon from '../components/Icon.jsx';
import IglesiaLogo from '../components/IglesiaLogo.jsx';
import ElegirFoto from '../components/ElegirFoto.jsx';

/** Nombre de la iglesia arriba y sus usuarios abajo. El administrador además cambia perfiles. */
export default function Miembros() {
  const { mode, church, people: todas = [], me, can, setChurchLogo, isTest, churchId, perfilesPorUid } = useStore();
  const equipo = useEquipoEstacion(mode === 'cloud' ? churchId : null);
  const people = conCuenta(todas, isTest);
  const sinCuenta = todas.length - people.length;
  const desde = useLocation().state?.from;
  if (mode !== 'cloud') {
    return (
      <div className="page">
        <p>Para ver los miembros, entra con tu iglesia.</p>
        <Link to="/iglesia">← Iglesia</Link>
      </div>
    );
  }
  const conRoles = people.map((p) => ({
    ...p,
    roles: rolesVisibles({ role: p.role, perfiles: perfilesPorUid?.get(p.key), enEquipo: equipo.get(p.key)?.estado === 'aceptado', esDueno: church?.ownerUid === p.key }),
  }));
  const sorted = conRoles.sort((a, b) => ordenRol(a.roles) - ordenRol(b.roles) || (a.name || '').localeCompare(b.name || '', 'es'));
  return (
    <div className="page">
      {desde === 'ajustes'
        ? <Link to="/ajustes" className="back">← Ajustes</Link>
        : <Link to="/iglesia" className="back">← Volver</Link>}
      <header className="iglesia-cabeza">
        <div className="perfil-foto">
          <IglesiaLogo className="logo-grande" size="2.4rem" />
          {can.users && setChurchLogo && (
            <ElegirFoto className="perfil-camara" modo="contener" label="Cambiar logo" onFoto={setChurchLogo}>
              <Icon name="camera" />
            </ElegirFoto>
          )}
        </div>
        <h1>{church?.name}</h1>
        {can.users && church?.logo && <button className="btn ghost small" onClick={() => setChurchLogo(null)}>Quitar logo</button>}
      </header>
      <p className="muted">{people.length} {people.length === 1 ? 'persona usa' : 'personas usan'} la app{sinCuenta > 0 ? <> · las otras {sinCuenta} están en <Link to="/congrega/personas">Mi iglesia</Link></> : ''}</p>
      {can.users ? (
        <div className="cg"><CongregaProvider><PerfilesAcceso /></CongregaProvider></div>
      ) : (
        <ul className="card miembros">
          {sorted.map((p) => (
            <li key={p.key}>
              <Avatar name={p.name} personKey={p.key} />
              <span className="grow"><strong>{p.name}</strong>{p.key === me?.key && <span className="muted"> (tú)</span>}<span className="miembros-roles">{p.roles.map((r) => <span key={r} className={`role-pill role-${r}`}>{nombrePerfil(r)}</span>)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
