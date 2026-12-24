// Lobby "Iglesia": lo primero que se ve después de entrar, antes de elegir app.
// Aquí vive todo lo de pertenecer a una iglesia (quién es tu iglesia, cuántos hermanos hay, invitar,
// cambiar, unirse, crear o salir), para no repetirlo en cada app. Sin iglesia solo se puede usar Adora.
import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { Link, useNavigate } from 'react-router-dom';
import { conCuenta, useStore } from '../lib/store.jsx';
import Icon from '../components/Icon.jsx';
import LogoApp from '../components/LogoApp.jsx';
import Saludo from '../components/Saludo.jsx';
import IglesiaLogo from '../components/IglesiaLogo.jsx';
import Avatares, { Avatar } from '../components/Avatares.jsx';
import MisIglesias from '../components/MisIglesias.jsx';
import InvitarCard from '../components/InvitarCard.jsx';
import { CodigoAcceso } from '../components/Administracion.jsx';
import Vienes from '../components/Vienes.jsx';
import { ServicioSemanal } from '../components/ServicioSemanal.jsx';
import { avisoSinIglesia } from '../components/BarraApps.jsx';
import { useAuth } from '../lib/cloud.jsx';
import { AvisoRespaldo } from './Respaldo.jsx';
import { CerrarSesion, Fila, SalirIglesia } from '../components/Comunicacion.jsx';
import { APPS, elegirApp } from '../congrega/apps.js';
import { AvisosEstacion, useEquipoEstacion } from '../congrega/estacion.jsx';
import { entradaPermisos, nombrePerfil, permisosDe } from '../congrega/permisos.js';
import { PasosLobby } from './PrimerosPasos.jsx';
import '../congrega/congrega.css';

/** Los perfiles de quien usa la app, para mostrarlos bajo su nombre. */
export function etiquetasDe({ p, role, misPerfiles = [], enEquipo }) {
  const t = [p.dueno ? 'Dueño' : nombrePerfil(role)];
  if (!p.admin) {
    misPerfiles.forEach((x) => t.push(nombrePerfil(x)));
    if (enEquipo) t.push('Equipo de asistencia');
  }
  return t;
}

export default function Lobby() {
  const { mode, church, churchId, myUid, me, role, misPerfiles = [], vistaComo, people: todas = [], isTest, can, plan } = useStore();
  const { profile } = useAuth() || {};
  const tieneIglesia = Object.keys(profile?.churches || {}).length > 0;
  const navigate = useNavigate();
  const conIglesia = mode === 'cloud' && Boolean(church);
  const equipo = useEquipoEstacion(conIglesia ? churchId : null);
  const mio = equipo.get(myUid)?.estado;
  const p = permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, mio === 'aceptado'));
  const delEquipo = p.marca || mio === 'invitado' || mio === 'aceptado';
  const usan = conCuenta(todas, isTest);
  // Cuántos hermanos activos: solo quien puede ver el estado (Pastor y Administrador) sabe quién está inactivo o falleció.
  const [estados, setEstados] = useState(null);
  const [tipos, setTipos] = useState(null);
  const [opciones, setOpciones] = useState(false);
  useEffect(() => {
    if (!conIglesia || !p.pastor) { setEstados(null); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'estadoPersonas'), (s) => setEstados(new Map(s.docs.map((d) => [d.id, d.data()]))), () => setEstados(null));
  }, [conIglesia, p.pastor, churchId]);
  // Las visitas no cuentan: así el número es el mismo que en Mi iglesia → Personas.
  useEffect(() => {
    if (!conIglesia || !p.pastor) { setTipos(null); return undefined; }
    return onSnapshot(collection(db, 'churches', churchId, 'clasificacionPersonas'), (s) => setTipos(new Map(s.docs.map((d) => [d.id, d.data().tipo]))), () => setTipos(null));
  }, [conIglesia, p.pastor, churchId]);
  const activos = estados && tipos ? todas.filter((x) => !x.ejemplo && (estados.get(x.key)?.estado || x.estado) !== 'inactivo' && (tipos.get(x.key) ?? x.tipo) !== 'Visita').length : null;

  const apps = (
    <div className="cg-apps">
      {APPS.map((a, i) => {
        const sinIglesia = a.iglesia && !conIglesia;
        // Asistencia está abierta a todos: quien no es del equipo ve para qué sirve y puede pedir entrar.
        const sinEquipo = !sinIglesia && a.equipo && !delEquipo;
        const bloqueada = sinIglesia;
        return (
          <button key={a.id} type="button" className="card cg-app" data-app={a.id} style={{ '--i': i }} disabled={bloqueada} onClick={() => { elegirApp(a.id); navigate(a.ruta); }}>
            <span className="cg-app-icono logo-cuadro"><LogoApp id={a.id} /></span>
            <span className="cg-quien"><span className="cg-nombre">{a.nombre}</span><span className="cg-meta">{sinIglesia ? `${avisoSinIglesia(profile)}.` : sinEquipo ? 'Conoce cómo funciona y ofrécete para ayudar.' : a.texto}</span></span>
            <Icon name="chevronRight" size="1.3em" className="cg-app-flecha" />
          </button>
        );
      })}
    </div>
  );

  // Sin iglesia: unirse o crear una. Mientras tanto, solo Adora.
  if (!conIglesia) {
    return (
      <div className="page cg cg-stack cg-hub lobby">
        <h1 className="cg-titulo">Tu iglesia</h1>
        <p className="muted">{tieneIglesia ? 'Entra a tu iglesia para usar todas las apps.' : 'Únete a tu iglesia con el código que te dé su Administrador. Mientras tanto puedes usar Adora.'}</p>
        <MisIglesias />
        <h2 className="lobby-seccion">Apps</h2>
        {apps}
        <CerrarSesion />
      </div>
    );
  }

  return (
    <div className="page cg cg-stack cg-hub lobby">
      <Saludo nombre={me?.name} />
      <section className="card lobby-iglesia">
        <div className="lobby-iglesia-fila">
          <IglesiaLogo className="logo-tarjeta" />
          <div className="grow">
            <h1 className="lobby-nombre">{church.name}</h1>
            <span className="muted">{activos != null && <>{activos} {activos === 1 ? 'hermano activo' : 'hermanos activos'} · </>}{usan.length} {usan.length === 1 ? 'usa' : 'usan'} la app</span>
          </div>
        </div>
        <Avatares people={usan} max={7} size="sm" />
        <Link to="/ajustes/perfil" state={{ from: 'lobby' }} className="lobby-yo">
          <Avatar name={me?.name || '?'} personKey={me?.key} photo={me?.photo || ''} size="md" />
          <span className="grow">
            <strong>{me?.name}</strong>
            <span className="lobby-etiquetas">{etiquetasDe({ p, role, misPerfiles, enEquipo: mio === 'aceptado' }).map((e) => <span key={e} className="cg-chip">{e}</span>)}</span>
          </span>
          <span className="lobby-perfil">Mi perfil <Icon name="chevronRight" /></span>
        </Link>
        {/* Todo lo de la iglesia queda guardado detrás de un solo botón, para que el lobby se vea limpio. */}
        <button type="button" className="lobby-opciones-boton" aria-expanded={opciones} onClick={() => setOpciones((v) => !v)}>
          <Icon name="settings" /> <span className="grow">Opciones de la iglesia</span>
          <span className="lobby-opciones-flecha" aria-hidden="true">{opciones ? '▴' : '▾'}</span>
        </button>
        {opciones && <div className="grupo-filas lobby-filas">
          <Fila label={<><Icon name="users" /> {can?.users ? 'Personas y accesos' : 'Quiénes usan la app'}</>} to="/iglesia/accesos" />
          {(p.pastor || p.asisAdmin) && <Fila label={<><Icon name="hand" /> Visitas</>} to="/iglesia/visitas" />}
          {p.dueno && plan?.plan !== 'gratis' && <Fila label={<><Icon name="tag" /> Plan y cupones</>} to="/iglesia/plan" />}
          {can?.users && <Fila label={<><Icon name="download" /> Respaldo</>} to="/iglesia/respaldo" />}
          <ServicioSemanal />
          <InvitarCard />
          <CodigoAcceso />
          {can?.users && <Fila label={<><Icon name="bulb" /> Primeros pasos</>} to="/iglesia/primeros-pasos" />}
          <MisIglesias actual={church.id} soloFilas />
          <SalirIglesia soloFilas />
        </div>}
      </section>

      <Vienes breve />
      <AvisoRespaldo />
      <PasosLobby />
      <AvisosEstacion ofrecer />
      <h2 className="lobby-seccion">Apps</h2>
      {apps}
      <CerrarSesion />
    </div>
  );
}
