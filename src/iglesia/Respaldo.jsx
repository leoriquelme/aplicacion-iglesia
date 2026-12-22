// Respaldo de toda la iglesia (lobby → Opciones de la iglesia → Respaldo): descargar y restaurar.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import { descargar } from '../lib/descargar.js';
import { ACCION_RESPALDO, ACCION_RESTAURAR, MIN_CLAVE, cifrar, descifrar, leerArchivo, nombreColeccion, planRestaurar, tocaRespaldar } from '../lib/respaldo.js';
import { escribirPlan, leerIglesia, ultimoRespaldo } from '../lib/respaldoNube.js';
import { registrar } from '../congrega/estacion.jsx';
import { entradaPermisos, permisosDe } from '../congrega/permisos.js';
import Icon from '../components/Icon.jsx';
import '../congrega/congrega.css';

const largo = (f) => new Date(f).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
const cuantos = (o) => Object.keys(o || {}).length;
const problema = (e) => (e?.code === 'unavailable' ? 'No hay conexión a internet. Prueba de nuevo cuando tengas señal.'
  : e?.code === 'permission-denied' ? 'Firebase no dejó leer todos los datos, así que no se hizo el respaldo.' : e?.message || String(e));

function useMisPermisos() {
  const { role, misPerfiles = [], vistaComo, church, myUid } = useStore();
  return permisosDe(entradaPermisos({ role, misPerfiles, vistaComo, church, myUid }, false));
}

function Descargar({ perms, onListo }) {
  const { church, churchId, myUid, me } = useStore();
  const [clave, setClave] = useState('');
  const [otra, setOtra] = useState('');
  const [ver, setVer] = useState(false);
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const [listo, setListo] = useState(null);
  const corta = clave.length > 0 && clave.length < MIN_CLAVE;
  const distinta = otra.length > 0 && otra !== clave;
  const puede = clave.length >= MIN_CLAVE && otra === clave && !estado;

  const hacer = async (e) => {
    e.preventDefault();
    if (!puede) return;
    setError(''); setListo(null); setEstado('Juntando los datos…');
    try {
      const colecciones = await leerIglesia(db, churchId, { verNotas: perms.verNotas, dueno: perms.dueno });
      setEstado('Protegiendo con tu clave…');
      const fecha = new Date();
      const texto = await cifrar({ fecha: fecha.toISOString(), iglesia: { id: churchId, name: church.name, logo: church.logo || '' }, colecciones }, clave);
      const nombre = `respaldo-${churchId.replace(/\s+/g, '-')}-${fecha.toISOString().slice(0, 10)}.json`;
      descargar(nombre, texto);
      await registrar(churchId, myUid, me?.name, ACCION_RESPALDO);
      setListo({ nombre, texto, colecciones });
      onListo(fecha.getTime());
      setClave(''); setOtra('');
    } catch (err) { setError(problema(err)); } finally { setEstado(''); }
  };

  return (
    <form className="card cg-stack respaldo" onSubmit={hacer}>
      <h2><Icon name="download" /> Descargar</h2>
      <p className="muted">Un archivo con personas, familias, fichas, asistencia, canciones y servicios. Trae datos privados, por eso se protege con una clave.</p>
      {!perms.verNotas && <div className="cg-aviso info">Tu respaldo no incluye las notas pastorales y de salud: solo las ven el Dueño y los Pastores.</div>}
      <label className="cg-dato"><span>Clave (mínimo {MIN_CLAVE})</span>
        <input type={ver ? 'text' : 'password'} autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} />
        {corta && <small className="muted">Le faltan {MIN_CLAVE - clave.length}.</small>}
      </label>
      <label className="cg-dato"><span>Repite la clave</span>
        <input type={ver ? 'text' : 'password'} autoComplete="new-password" value={otra} onChange={(e) => setOtra(e.target.value)} />
        {distinta && <small className="muted">Las dos claves no son iguales.</small>}
      </label>
      <label className="cg-row"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar la clave</label>
      <div className="cg-aviso">Anota la clave en un lugar seguro. Si se pierde, nadie puede abrir el archivo.</div>
      <button type="submit" className="btn primary" disabled={!puede}><Icon name="download" /> {estado || 'Descargar respaldo'}</button>
      {error && <div className="cg-aviso" role="alert">{error}</div>}
      {listo && (
        <div className="cg-aviso ok" role="status">
          <strong>✓ Respaldo descargado</strong>
          <div>{cuantos(listo.colecciones.people)} personas, {cuantos(listo.colecciones.asistencia)} asistencias, {cuantos(listo.colecciones.songs)} canciones y {cuantos(listo.colecciones.events)} servicios.</div>
          <div>Guárdalo fuera de este equipo, por ejemplo en tu Google Drive.</div>
          <button type="button" className="btn small" onClick={() => descargar(listo.nombre, listo.texto)}>¿No bajó? Descargar otra vez</button>
        </div>
      )}
    </form>
  );
}

function Restaurar({ perms }) {
  const { churchId, myUid, me } = useStore();
  const fileRef = useRef(null);
  const [archivo, setArchivo] = useState(null);
  const [clave, setClave] = useState('');
  const [abierto, setAbierto] = useState(null); // { datos, actual }
  const [modo, setModo] = useState('faltan');
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const [fin, setFin] = useState(null);

  const revisar = async (datos) => {
    if (datos.iglesia && datos.iglesia.id !== churchId) throw new Error(`Este respaldo es de otra iglesia (${datos.iglesia.name}). Entra a esa iglesia para restaurarlo.`);
    setEstado('Comparando con lo que hay hoy…');
    const actual = await leerIglesia(db, churchId, { verNotas: perms.verNotas, soloRestaurables: true });
    setModo('faltan');
    setAbierto({ datos, actual });
  };
  const elegir = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(''); setFin(null); setAbierto(null); setArchivo(null); setClave('');
    try {
      const r = leerArchivo(await file.text());
      if (r.cifrado) setArchivo(r.archivo); else await revisar(r.datos);
    } catch (err) { setError(problema(err)); } finally { setEstado(''); }
  };
  const abrir = async (e) => {
    e.preventDefault();
    setError(''); setEstado('Abriendo…');
    try { await revisar(await descifrar(archivo, clave)); setArchivo(null); setClave(''); } catch (err) { setError(problema(err)); } finally { setEstado(''); }
  };

  const plan = abierto ? planRestaurar(abierto.datos.colecciones, abierto.actual, { modo, myUid, verNotas: perms.verNotas }) : [];
  const total = plan.reduce((n, g) => n + g.docs.length, 0);
  const restaurar = async () => {
    setError(''); setEstado(`Restaurando 0 de ${total}…`);
    try {
      const r = await escribirPlan(db, churchId, plan, (n) => setEstado(`Restaurando ${n} de ${total}…`));
      await registrar(churchId, myUid, me?.name, ACCION_RESTAURAR, '', `${r.escritos} datos del respaldo del ${abierto.datos.fecha.slice(0, 10)}${r.fallas.length ? `, ${r.fallas.length} no se pudieron` : ''}`);
      setFin(r); setAbierto(null);
    } catch (err) { setError(problema(err)); } finally { setEstado(''); }
  };

  return (
    <section className="card cg-stack respaldo">
      <h2><Icon name="upload" /> Restaurar</h2>
      <p className="muted">Si algo se borró por error, elige el archivo del respaldo. Antes de cambiar nada te muestra qué va a volver.</p>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={elegir} />
      {!abierto && <button type="button" className="btn" disabled={Boolean(estado)} onClick={() => fileRef.current?.click()}><Icon name="folder" /> {archivo ? 'Elegir otro archivo' : 'Elegir archivo'}</button>}
      {archivo && (
        <form className="cg-stack" onSubmit={abrir}>
          <label className="cg-dato"><span>Clave del respaldo{archivo.fecha ? ` del ${largo(archivo.fecha)}` : ''}</span>
            <input type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} />
          </label>
          <button type="submit" className="btn primary" disabled={!clave || Boolean(estado)}>{estado || 'Abrir'}</button>
        </form>
      )}
      {abierto && (
        <div className="cg-stack">
          <strong>Respaldo{abierto.datos.fecha ? ` del ${largo(abierto.datos.fecha)}` : ''}</strong>
          <label className="cg-row"><input type="radio" name="modo" checked={modo === 'faltan'} disabled={Boolean(estado)} onChange={() => setModo('faltan')} /> <span>Recuperar solo lo que falta. Lo que hay hoy no cambia.</span></label>
          <label className="cg-row"><input type="radio" name="modo" checked={modo === 'todo'} disabled={Boolean(estado)} onChange={() => setModo('todo')} /> <span>Volver todo a como estaba. Se pierden los cambios hechos después en esos mismos datos.</span></label>
          {total ? (
            <>
              <ul className="respaldo-plan">
                {plan.map((g) => (
                  <li key={g.id}><span>{nombreColeccion(g.id)}</span><span className="muted">{[g.nuevos && `${g.nuevos} por recuperar`, g.cambiados && `${g.cambiados} por cambiar`].filter(Boolean).join(' · ')}</span></li>
                ))}
              </ul>
              <div className="cg-aviso">También vuelve lo que se borró a propósito después de esa fecha. Si alguien pidió eliminar sus datos, bórralo de nuevo al terminar. Los roles no se restauran.</div>
            </>
          ) : <div className="cg-aviso ok">{modo === 'faltan' ? 'No falta nada de lo que hay en este respaldo.' : 'Todo está igual que en este respaldo.'}</div>}
          <div className="cg-row">
            {total > 0 && <button type="button" className="btn primary" disabled={Boolean(estado)} onClick={restaurar}>{estado || `Restaurar ${total}`}</button>}
            <button type="button" className="btn ghost" disabled={Boolean(estado)} onClick={() => setAbierto(null)}>{total ? 'Cancelar' : 'Cerrar'}</button>
          </div>
        </div>
      )}
      {estado && !archivo && !abierto && <p className="muted">{estado}</p>}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
      {fin && (
        <div className={`cg-aviso${fin.fallas.length ? '' : ' ok'}`} role="status">
          {fin.fallas.length ? '' : '✓ '}Se restauraron {fin.escritos} datos.
          {fin.fallas.length > 0 && <> {fin.fallas.length} no se pudieron: {[...new Set(fin.fallas.map((f) => nombreColeccion(f.coleccion)))].join(', ')}.</>}
        </div>
      )}
    </section>
  );
}

/** Fecha del último respaldo: undefined mientras carga o si no se puede saber (solo el Dueño la ve). */
function useUltimo(activo) {
  const { churchId } = useStore();
  const [ultimo, setUltimo] = useState();
  useEffect(() => {
    setUltimo(undefined);
    if (!activo || !churchId) return undefined;
    let vivo = true;
    ultimoRespaldo(db, churchId).then((x) => vivo && setUltimo(x)).catch(() => {});
    return () => { vivo = false; };
  }, [activo, churchId]);
  return ultimo;
}

const MIN_PERSONAS = 10; // una iglesia recién creada todavía no tiene qué perder
const DIAS_DESPUES = 7;

/** En el lobby, solo para el Dueño: avisa cuando pasó un mes sin respaldar. */
export function AvisoRespaldo() {
  const { mode, churchId, people = [], isTest } = useStore();
  const perms = useMisPermisos();
  const guardado = `respaldo.despues:${churchId}`;
  const leer = () => { try { return Number(localStorage.getItem(guardado)) || 0; } catch { return 0; } };
  const [despues, setDespues] = useState(leer);
  const revisar = mode === 'cloud' && perms.dueno && !isTest && people.length >= MIN_PERSONAS && despues < Date.now();
  const ultimo = useUltimo(revisar);
  if (!revisar || ultimo === undefined) return null;
  const dias = tocaRespaldar(ultimo);
  if (dias === null) return null;
  const posponer = () => {
    const t = Date.now() + DIAS_DESPUES * 86400000;
    try { localStorage.setItem(guardado, String(t)); } catch { /* sin almacenamiento */ }
    setDespues(t);
  };
  return (
    <section className="card respaldo-aviso">
      <span className="grow"><strong>{dias === Infinity ? 'Todavía no hay un respaldo de tu iglesia' : `Hace ${dias} días que no respaldas`}</strong>
        <span className="muted">Descarga una copia para no perder las personas ni la asistencia.</span></span>
      <span className="cg-row"><Link to="/iglesia/respaldo" className="btn small primary">Respaldar</Link>
        <button type="button" className="btn small ghost" onClick={posponer}>Más tarde</button></span>
    </section>
  );
}

export default function Respaldo() {
  const { mode, can } = useStore();
  const perms = useMisPermisos();
  const guardado = useUltimo(mode === 'cloud' && perms.dueno);
  const [reciente, setReciente] = useState(0);
  const ultimo = reciente || guardado;
  return (
    <div className="page">
      <Link to="/iglesia" className="back">← Volver</Link>
      <h1>Respaldo</h1>
      {mode !== 'cloud' || !can.users ? <p>El respaldo lo hacen el Dueño y los Administradores de la iglesia.</p> : (
        <div className="cg cg-stack">
          {ultimo !== undefined && <p className="muted">{ultimo ? `Último respaldo: ${largo(ultimo)}.` : 'Todavía no hay ningún respaldo.'}</p>}
          <Descargar perms={perms} onListo={setReciente} />
          <Restaurar perms={perms} />
        </div>
      )}
    </div>
  );
}
