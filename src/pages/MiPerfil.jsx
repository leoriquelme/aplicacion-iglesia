// Mi perfil: todo lo mío en una sola pantalla. Arriba, lo de mi cuenta (foto, nombre, nacimiento, equipos);
// abajo, con una iglesia abierta, mis datos de contacto, mi familia y el directorio.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { ROLES, useStore } from '../lib/store.jsx';
import { guardarMiNacimiento, useAuth } from '../lib/cloud.jsx';
import { formatoNacimiento, nacimientoValido } from '../lib/cumpleanos.js';
import { CAMPOS_CONTACTO, cambiosDeMisDatos, guardarMisDatos, miNacimiento } from '../lib/misDatos.js';
import { aparecerEnDirectorio, salirDelDirectorio, useDirectorio } from '../lib/directorio.jsx';
import { CIVIL, activo, nombreDe } from '../congrega/datos.jsx';
import { entradaPermisos, permisosDe } from '../congrega/permisos.js';
import { Avatar } from '../components/Avatares.jsx';
import { CerrarSesion, Fila, Grupo } from '../components/Comunicacion.jsx';
import ElegirFoto from '../components/ElegirFoto.jsx';
import { EquiposPerfil } from '../components/MisEquipos.jsx';
import Icon from '../components/Icon.jsx';
import '../congrega/congrega.css';

const hoyIso = () => {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
};

/** Mi ficha en la iglesia abierta. undefined = cargando, null = no se pudo leer, {} = todavía vacía. */
function useMiFicha(churchId, uid) {
  const [ficha, setFicha] = useState(undefined);
  useEffect(() => {
    setFicha(undefined);
    if (!churchId || !uid) return undefined;
    return onSnapshot(doc(db, 'churches', churchId, 'fichas', uid), (s) => setFicha(s.data() || {}), () => setFicha(null));
  }, [churchId, uid]);
  return ficha;
}

export default function MiPerfil() {
  const store = useStore();
  const { mode, me, role, church, churchId, myUid, people = [], updateMyName, setMyPhoto } = store;
  const { user, profile } = useAuth() || {};
  const { pathname, state } = useLocation();
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [msg, setMsg] = useState('');
  const cloud = mode === 'cloud';
  const ficha = useMiFicha(cloud ? churchId : '', myUid);
  const volver = state?.from === 'lobby' ? <Link to="/iglesia" className="back">← Volver</Link>
    : state?.from === 'congrega' ? <Link to="/congrega/ajustes" className="back">← Ajustes</Link>
    : pathname.startsWith('/congrega') ? null // es una pestaña de Mi iglesia
    : <Link to="/ajustes" className="back">← Ajustes</Link>;
  if (!cloud && mode !== 'personal') return <div className="page">{volver}</div>;

  const etiqueta = church?.ownerUid && church.ownerUid === myUid ? 'Dueño' : ROLES[role]?.label || 'Hermano';
  const yo = cloud ? people.find((p) => p.key === myUid) : null;
  const quien = { churchId, uid: myUid, nombre: me?.name };
  const enIglesia = yo ? nombreDe(yo) : '';

  const guardarNombre = async () => {
    if (!nombre.trim()) return;
    try {
      await updateMyName(nombre);
      setEditando(false);
      setMsg('');
    } catch {
      setMsg('No se pudo guardar. Revisa tu conexión.');
    }
  };

  return (
    <div className="page ajustes mi-perfil">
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

      <Grupo titulo="Sobre mí">
        {editando ? (
          <div className="fila">
            <input className="grow" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && guardarNombre()} autoFocus aria-label="Tu nombre" />
            <button className="btn primary small" disabled={!nombre.trim()} onClick={guardarNombre}>Guardar</button>
            <button className="btn ghost small" onClick={() => setEditando(false)}>Cancelar</button>
          </div>
        ) : (
          <Fila label="Nombre" valor={me?.name} onClick={() => { setNombre(me?.name || ''); setEditando(true); }} />
        )}
        {msg && <p className="error small fila">{msg}</p>}
        {enIglesia && enIglesia !== me?.name && <p className="muted small fila">En la lista de la iglesia apareces como {enIglesia}. Para cambiarlo, pídeselo al Administrador.</p>}
        {(!cloud || ficha !== undefined) && <Nacimiento fecha={miNacimiento(ficha, profile)} ficha={ficha} quien={quien} />}
        {cloud && <EquiposPerfil />}
        {user?.email && <Fila label="Entro con" valor={user.email} />}
      </Grupo>

      {cloud && ficha === null && <p className="error" role="alert">No se pudieron cargar tus datos de la iglesia. Revisa tu conexión y vuelve a entrar.</p>}
      {cloud && ficha && yo && (
        <>
          <MisDatos ficha={ficha} quien={quien} />
          <MiFamilia yo={yo} store={store} />
          <EnDirectorio churchId={churchId} uid={myUid} ficha={ficha} />
        </>
      )}
      <CerrarSesion />
    </div>
  );
}

/** Fecha de nacimiento (opcional): una sola para la cuenta y la iglesia. */
function Nacimiento({ fecha, ficha, quien }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState('');
  const [msg, setMsg] = useState('');
  const guardar = async (f) => {
    try {
      await guardarMiNacimiento(f);
      if (ficha) await guardarMisDatos(quien, ficha, { fechaNacimiento: f || '' }, ['fechaNacimiento']);
      setEditando(false);
      setMsg('');
    } catch {
      setMsg('No se pudo guardar. Revisa la fecha y tu conexión.');
    }
  };
  if (!editando) {
    return <Fila label="Fecha de nacimiento" valor={fecha ? formatoNacimiento(fecha) : 'Agregar'} onClick={() => { setValor(fecha); setMsg(''); setEditando(true); }} />;
  }
  return (
    <div className="fila nacimiento-editar">
      <span className="fila-label">Fecha de nacimiento</span>
      <div className="nacimiento-campos">
        <input type="date" value={valor} min="1900-01-01" max={hoyIso()} onChange={(e) => setValor(e.target.value)} aria-label="Fecha de nacimiento" autoFocus />
        <button className="btn primary small" disabled={!nacimientoValido(valor)} onClick={() => guardar(valor)}>Guardar</button>
        <button className="btn ghost small" onClick={() => setEditando(false)}>Cancelar</button>
        {fecha && <button className="btn ghost small" onClick={() => guardar(null)}>Quitar</button>}
      </div>
      <p className="muted small">Los hermanos ven solo el día y el mes, para saludarte.{ficha ? ' El año lo ven el Administrador y los Pastores.' : ''}</p>
      {msg && <p className="error small">{msg}</p>}
    </div>
  );
}

/** Mis datos de contacto: los ven solo el Administrador y los Pastores. Tocar cualquiera abre el formulario. */
function MisDatos({ ficha: d, quien }) {
  const [f, setF] = useState(null);
  const [campo, setCampo] = useState('');
  const [estado, setEstado] = useState('');
  const abrir = (k) => { setCampo(k); setEstado(''); setF({ ...d, consentimiento: Boolean(d.consentimiento) }); };
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const guardar = async (e) => {
    e.preventDefault();
    setEstado('guardando');
    try {
      const { datos, cambios } = cambiosDeMisDatos(d, f, hoyIso());
      await guardarMisDatos(quien, d, datos, cambios);
      setF(null);
      setEstado('ok');
    } catch {
      setEstado('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
    }
  };

  if (!f) {
    const ver = (k, tipo) => (d[k] ? (tipo === 'date' ? formatoNacimiento(d[k]) : d[k]) : 'Agregar');
    return (
      <div>
        <Grupo titulo="Mis datos en la iglesia">
          {estado === 'ok' && <p className="fila small" role="status">Listo, tus datos quedaron guardados.</p>}
          {CAMPOS_CONTACTO.map(([k, l, tipo]) => <Fila key={k} label={l} valor={ver(k, tipo)} onClick={() => abrir(k)} />)}
          <Fila label="Género" valor={ver('genero')} onClick={() => abrir('genero')} />
          <Fila label="Estado civil" valor={ver('estadoCivil')} onClick={() => abrir('estadoCivil')} />
          <Fila label="Correos de la iglesia" valor={d.noCorreos ? 'No quiero recibir' : 'Sí, recibo'} onClick={() => abrir('noCorreos')} />
          {d.consentimiento
            ? <Fila label="Permiso para usar mis datos" valor={d.fechaConsentimiento ? `Dado el ${formatoNacimiento(d.fechaConsentimiento)}` : 'Dado'} />
            : <Fila label="Permiso para usar mis datos" valor="Dar permiso" onClick={() => abrir('consentimiento')} />}
        </Grupo>
        <p className="muted small mi-perfil-nota">Estos datos los ven solo el Administrador y los Pastores.</p>
      </div>
    );
  }
  return (
    <form className="card cg cg-stack mi-perfil-form" onSubmit={guardar}>
      <h2 className="grupo-titulo">Mis datos en la iglesia</h2>
      <div className="cg-grid">
        {CAMPOS_CONTACTO.map(([k, l, tipo]) => (
          <label key={k} className={`cg-dato${k === 'direccion' ? ' full' : ''}`}><span>{l}</span><input type={tipo} value={f[k] || ''} autoFocus={campo === k} onChange={poner(k)} /></label>
        ))}
        <label className="cg-dato"><span>Género</span>
          <select value={f.genero || ''} autoFocus={campo === 'genero'} onChange={poner('genero')}><option value="">—</option>{['Femenino', 'Masculino', 'Prefiere no decir'].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="cg-dato"><span>Estado civil</span>
          <select value={f.estadoCivil || ''} autoFocus={campo === 'estadoCivil'} onChange={poner('estadoCivil')}><option value="">—</option>{CIVIL.map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="mi-perfil-casilla">
          <input type="checkbox" className="cg-checkbox" checked={!f.noCorreos} autoFocus={campo === 'noCorreos'} onChange={(e) => setF({ ...f, noCorreos: !e.target.checked })} />
          <span>Quiero recibir los correos que envía la iglesia (avisos, actividades).</span>
        </label>
        {!d.consentimiento && (
          <label className="mi-perfil-casilla">
            <input type="checkbox" className="cg-checkbox" checked={Boolean(f.consentimiento)} autoFocus={campo === 'consentimiento'} onChange={(e) => setF({ ...f, consentimiento: e.target.checked })} />
            <span>Autorizo a la iglesia a guardar mis datos para contactarme y acompañarme (Ley 21.719).</span>
          </label>
        )}
      </div>
      {estado && !['ok', 'guardando'].includes(estado) && <p className="error" role="alert">{estado}</p>}
      <div className="cg-row">
        <button type="submit" className="btn primary" disabled={estado === 'guardando'}>{estado === 'guardando' ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="btn ghost" onClick={() => { setF(null); setEstado(''); }}>Cancelar</button>
      </div>
    </form>
  );
}

/** Mi familia en la iglesia. La arma el Administrador; aquí solo se mira. */
function MiFamilia({ yo, store }) {
  const { churchId, people } = store;
  const [familia, setFamilia] = useState(null);
  const [inactivos, setInactivos] = useState([]);
  const id = yo.familiaId;
  const parientes = id ? people.filter((m) => m.familiaId === id && m.key !== yo.key) : [];
  const claves = parientes.map((m) => m.key).join(',');
  const verEstado = permisosDe(entradaPermisos(store, false)).verPrivado;
  useEffect(() => {
    setFamilia(null);
    if (!id) return undefined;
    return onSnapshot(doc(db, 'churches', churchId, 'families', id), (s) => setFamilia(s.data() || null), () => {});
  }, [churchId, id]);
  // Quien puede ver el estado (Administrador y Pastores) no ve aquí a los familiares inactivos.
  useEffect(() => {
    if (!verEstado || !claves) { setInactivos([]); return undefined; }
    let vigente = true;
    Promise.all(claves.split(',').map((k) => getDoc(doc(db, 'churches', churchId, 'estadoPersonas', k)).then((s) => (s.data()?.estado === 'inactivo' ? k : ''))))
      .then((x) => { if (vigente) setInactivos(x.filter(Boolean)); }).catch(() => {});
    return () => { vigente = false; };
  }, [churchId, verEstado, claves]);
  const ver = parientes.filter((m) => activo(m) && !inactivos.includes(m.key));
  return (
    <Grupo titulo={familia ? `Mi familia: ${familia.name}` : 'Mi familia'}>
      {ver.map((m) => (
        <div key={m.key} className="fila">
          <Avatar name={nombreDe(m)} personKey={m.key} photo={m.photo || ''} size="sm" />
          <span>{nombreDe(m)}</span>
          {m.rolFamilia && <span className="fila-valor">{m.rolFamilia}</span>}
        </div>
      ))}
      {!ver.length && <p className="muted small fila">{id ? 'Solo tú por ahora.' : 'Todavía no estás en una familia. Pídele al Administrador que te agregue.'}</p>}
    </Grupo>
  );
}

/** Aparecer (o no) en el directorio de hermanos con mi celular y correo. Es voluntario. */
function EnDirectorio({ churchId, uid, ficha }) {
  const dir = useDirectorio(churchId);
  const mio = dir.get(uid);
  const [conCorreo, setConCorreo] = useState(false);
  const [msg, setMsg] = useState('');
  const tel = (ficha.telefono || '').trim();
  const hacer = (f, ok) => f().then(() => setMsg(ok)).catch(() => setMsg('No se pudo. Revisa tu conexión.'));
  return (
    <section className="grupo">
      <h2 className="grupo-titulo">Directorio de hermanos</h2>
      <div className="card cg-stack">
        {mio ? (
          <>
            <p className="small">Apareces en el <Link to="/congrega/directorio">directorio</Link> con tu celular{mio.email ? ' y tu correo' : ''}. Solo lo ven los hermanos de la iglesia.</p>
            <div className="cg-row">
              {(mio.telefono !== tel) && tel && <button type="button" className="btn small" onClick={() => hacer(() => aparecerEnDirectorio(churchId, uid, { telefono: tel, email: mio.email ? ficha.email : '' }), 'Listo: actualizado.')}>Usar mi celular nuevo</button>}
              <button type="button" className="btn small ghost" onClick={() => hacer(() => salirDelDirectorio(churchId, uid), 'Listo: ya no apareces en el directorio.')}>Dejar de aparecer</button>
            </div>
          </>
        ) : (
          <>
            <p className="small">Si quieres, los hermanos pueden ver tu celular para llamarte o escribirte por WhatsApp. Es voluntario y lo puedes quitar cuando quieras.</p>
            {tel ? (
              <>
                {ficha.email && <label className="mi-perfil-casilla small"><input type="checkbox" className="cg-checkbox" checked={conCorreo} onChange={(e) => setConCorreo(e.target.checked)} /> Mostrar también mi correo</label>}
                <div><button type="button" className="btn small primary" onClick={() => hacer(() => aparecerEnDirectorio(churchId, uid, { telefono: tel, email: conCorreo ? ficha.email || '' : '' }), 'Listo: ya apareces en el directorio.')}>Aparecer en el directorio</button></div>
              </>
            ) : <p className="muted small">Primero agrega tu celular, más arriba.</p>}
          </>
        )}
        {msg && <p className="small" role="status">{msg}</p>}
      </div>
    </section>
  );
}
