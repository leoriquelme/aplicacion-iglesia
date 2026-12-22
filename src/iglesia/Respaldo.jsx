// Respaldo de toda la iglesia (lobby → Opciones de la iglesia): descargar un archivo con todo y volver a cargarlo.
// Solo el Administrador. El plan gratis de Firebase no hace copias solo, por eso se descarga a mano.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../lib/firebase.js';
import { useStore } from '../lib/store.jsx';
import { descargar } from '../lib/descargar.js';
import { todayISO } from '../lib/dates.js';
import { COLECCIONES, cuantos, leerRespaldo } from '../lib/respaldo.js';
import { cargarRespaldo, crearRespaldo, revisarRespaldo } from '../lib/respaldoNube.js';
import { registrar } from '../congrega/estacion.jsx';
import Icon from '../components/Icon.jsx';
import '../congrega/congrega.css';

const claveUltimo = (id) => `ultimo-respaldo:${id}`;
const leerUltimo = (id) => { try { return localStorage.getItem(claveUltimo(id)) || ''; } catch { return ''; } };
const fecha = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
};
const explicar = (e) => (e.code === 'unavailable' ? 'No hay conexión a internet. Inténtalo de nuevo cuando tengas señal.'
  : e.code === 'resource-exhausted' ? 'Se llegó al límite diario del plan gratis de Firebase. Inténtalo mañana.'
  : e.message);
const nombres = (ids) => COLECCIONES.filter((c) => ids.includes(c.id)).map((c) => c.varios).join(', ');

function Descargar() {
  const { church, churchId, myUid, me } = useStore();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(null);
  const [ultimo, setUltimo] = useState(() => leerUltimo(churchId));

  const bajar = async () => {
    setOcupado(true); setError(''); setListo(null);
    try {
      const r = await crearRespaldo(db, churchId);
      descargar(`respaldo-${churchId.replace(/\s+/g, '-')}-${todayISO()}.json`, JSON.stringify(r));
      try { localStorage.setItem(claveUltimo(churchId), r.fecha); } catch { /* sin espacio */ }
      setUltimo(r.fecha);
      setListo(r);
      registrar(churchId, myUid, me?.name, 'Descargó un respaldo');
    } catch (e) { setError(`No se pudo hacer el respaldo. ${explicar(e)}`); }
    setOcupado(false);
  };

  return (
    <section className="card cg-stack">
      <h2>Descargar</h2>
      <p>Guarda en un archivo todo lo de {church.name}: personas, familias, asistencia, canciones, eventos, listas y más.</p>
      <p className="muted">{ultimo ? `Último respaldo desde este equipo: ${fecha(ultimo)}.` : 'Todavía no has descargado un respaldo desde este equipo.'}</p>
      <div><button type="button" className="btn primary" disabled={ocupado} onClick={bajar}><Icon name="download" /> {ocupado ? 'Reuniendo los datos…' : 'Descargar respaldo'}</button></div>
      {error && <div className="cg-aviso" role="alert">{error}</div>}
      {listo && (
        <div className="cg-aviso info" role="status">
          <strong>Respaldo descargado.</strong> Trae {COLECCIONES.map((c) => [c, Object.keys(listo.datos[c.id] || {}).length]).filter(([, n]) => n).map(([c, n]) => cuantos(c, n)).join(', ')}.
          {listo.sinPermiso.length > 0 && <><br /><strong>No incluye:</strong> {nombres(listo.sinPermiso)}, porque tu rol no puede verlo. Para un respaldo completo, descárgalo con la cuenta del Dueño.</>}
        </div>
      )}
      <p className="muted small">El archivo trae teléfonos, direcciones y notas pastorales. Guárdalo en un lugar privado, como tu Google Drive, y no lo compartas.</p>
    </section>
  );
}

function Cargar() {
  const { church, churchId, myUid, me } = useStore();
  const fileRef = useRef(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const [rev, setRev] = useState(null);
  const [reemplazar, setReemplazar] = useState(false);
  const [listo, setListo] = useState(null);

  const elegir = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(''); setListo(null); setRev(null); setReemplazar(false); setOcupado('Comparando con lo que hay hoy…');
    try {
      const respaldo = leerRespaldo(await file.text(), { id: churchId, name: church.name });
      setRev({ respaldo, ...(await revisarRespaldo(db, churchId, respaldo, myUid)) });
    } catch (er) { setError(explicar(er)); }
    setOcupado('');
  };

  const cargar = async () => {
    setError(''); setOcupado('Cargando…');
    try {
      const r = await cargarRespaldo(db, churchId, rev, rev.respaldo, { reemplazar, avance: (n, total) => setOcupado(`Cargando ${n} de ${total}… No cierres esta pantalla.`) });
      setListo(r); setRev(null);
      registrar(churchId, myUid, me?.name, 'Cargó un respaldo', '', `${r.hechos} datos, respaldo del ${fecha(rev.respaldo.fecha)}`);
    } catch (er) { setError(`Se detuvo antes de terminar. ${explicar(er)} Puedes elegir el mismo archivo otra vez: sigue donde quedó.`); setRev(null); }
    setOcupado('');
  };

  const faltan = rev?.resumen.filter((c) => c.faltan) || [];
  const distintos = rev?.resumen.filter((c) => c.distintos) || [];
  const sinPermiso = rev?.resumen.filter((c) => c.sinPermiso) || [];
  const hayFaltantes = faltan.length > 0 || rev?.faltaLogo;
  return (
    <section className="card cg-stack">
      <h2>Volver a cargar</h2>
      <p>Si se borró algo por error, elige un respaldo y la app te muestra qué falta antes de cambiar nada.</p>
      <div>
        <button type="button" className="btn" disabled={Boolean(ocupado)} onClick={() => fileRef.current?.click()}><Icon name="upload" /> Elegir respaldo</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={elegir} />
      </div>
      {ocupado && <p className="muted" role="status">{ocupado}</p>}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
      {rev && !ocupado && (
        <div className="cg-stack">
          <h3>Respaldo{fecha(rev.respaldo.fecha) ? ` del ${fecha(rev.respaldo.fecha)}` : ''}</h3>
          <p>{hayFaltantes ? <><strong>Falta hoy:</strong> {[...faltan.map((c) => cuantos(c, c.faltan)), ...(rev.faltaLogo ? ['el logo'] : [])].join(', ')}.</> : 'No falta nada: todo lo del respaldo sigue en la app.'}</p>
          {distintos.length > 0 && (
            <>
              <p><strong>Cambió desde entonces:</strong> {distintos.map((c) => cuantos(c, c.distintos)).join(', ')}.</p>
              <label className="cg-row"><input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} /> <span>Volver también eso a como estaba. Se pierden los cambios hechos después del respaldo.</span></label>
            </>
          )}
          {sinPermiso.length > 0 && <p className="muted">Tu rol no puede cargar: {nombres(sinPermiso.map((c) => c.id))}.</p>}
          <div className="cg-row">
            {(hayFaltantes || reemplazar) && <button type="button" className={`btn ${reemplazar ? 'danger' : 'primary'}`} onClick={cargar}>{reemplazar ? 'Cargar y reemplazar' : 'Recuperar lo que falta'}</button>}
            <button type="button" className="btn ghost" onClick={() => setRev(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {listo && (
        <div className={`cg-aviso${Object.keys(listo.fallas).length ? '' : ' info'}`} role="status">
          <strong>Listo: se cargaron {listo.hechos.toLocaleString('es-CL')} datos.</strong>
          {Object.keys(listo.fallas).length > 0 && <> No se pudo cargar: {COLECCIONES.filter((c) => listo.fallas[c.id]).map((c) => cuantos(c, listo.fallas[c.id])).join(', ')}.</>}
          {listo.pendientes > 0 && <> Quedan {listo.pendientes.toLocaleString('es-CL')} por el límite diario del plan gratis: mañana elige el mismo archivo y sigue.</>}
        </div>
      )}
      <p className="muted small">Nunca borra lo que agregaste después. Los roles, el equipo de asistencia, las peticiones de oración y los teléfonos compartidos van en el archivo, pero no se cargan solos: cada persona los vuelve a poner o tú los asignas de nuevo.</p>
    </section>
  );
}

export default function Respaldo() {
  const { mode, church, can } = useStore();
  const puede = mode === 'cloud' && church && can?.users;
  return (
    <div className="page">
      <Link to="/iglesia" className="back">← Volver</Link>
      <h1>Respaldo</h1>
      {puede ? <div className="cg cg-stack"><Descargar /><Cargar /></div> : <p>Solo el Administrador de la iglesia puede hacer un respaldo.</p>}
    </div>
  );
}
