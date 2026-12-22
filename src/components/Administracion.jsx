import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { cleanCode, randomCode } from '../lib/cloud.jsx';
import Icon from './Icon.jsx';
import { descargar } from '../lib/descargar.js';
import { NOMBRES, nombreArchivo, personasCsv } from '../lib/respaldo.js';
import { FilaAbre } from './Comunicacion.jsx';

/** Código de acceso para entrar a la iglesia (solo el Administrador lo ve y lo cambia). */
export function CodigoAcceso() {
  const { can, getAccessCode, setAccessCode } = useStore();
  const [actual, setActual] = useState(null);
  const [nuevo, setNuevo] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!getAccessCode) return;
    getAccessCode().then((c) => { setActual(c); setNuevo(c); }).catch(() => setActual(''));
  }, [getAccessCode]);
  if (!can.users || !setAccessCode) return null;

  const guardar = async (code) => {
    try {
      await setAccessCode(code);
      setActual(code);
      setNuevo(code);
      setMsg(code ? '✓ Código guardado. Compártelo con los hermanos de tu iglesia. Quienes ya se unieron siguen dentro.' : '✓ Código quitado: nadie nuevo puede unirse hasta que pongas uno.');
    } catch (e) {
      setMsg(`No se pudo guardar: ${e.message.includes('permission') ? 'falta pegar las reglas nuevas en Firebase.' : e.message}`);
    }
  };

  return (
    <FilaAbre label={<><Icon name="key" /> Código de acceso</>} valor={actual ? <span className="codigo">{actual}</span> : null}>
      <p style={{ marginTop: 0 }}>Código actual: <strong className="codigo">{actual === null ? '…' : actual || 'sin código'}</strong></p>
      <div className="row gap wrap">
        <input className="code-input" value={nuevo} onChange={(e) => { setNuevo(cleanCode(e.target.value)); setMsg(''); }} placeholder="Ej. KXMPRT" maxLength={12} style={{ width: '10rem' }} aria-label="Nuevo código" />
        <button className="btn" onClick={() => { setNuevo(randomCode()); setMsg(''); }}>Generar al azar</button>
        <button className="btn primary" disabled={nuevo.length < 4 || nuevo === actual} onClick={() => guardar(nuevo)}>Guardar</button>
        {actual && <button className="btn ghost" onClick={() => guardar('')}>Quitar código (nadie nuevo podrá unirse)</button>}
      </div>
      {nuevo && nuevo.length < 4 && <p className="muted small">Mínimo 4 letras o números.</p>}
      {msg && <p className="small">{msg}</p>}
    </FilaAbre>
  );
}

/** Respaldo de la iglesia: descargar todo a un archivo, las personas para Excel, y restaurar canciones y eventos (solo el Administrador). */
export function Respaldo() {
  const { can, church, restoreBackup, leerTodo, soloLectura } = useStore();
  const fileRef = useRef(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  if (!can.users || !leerTodo) return null;

  const hacer = (que, fn) => async (...args) => {
    setBusy(que);
    setMsg('');
    try { setMsg(await fn(...args)); } catch (err) { setMsg(`No se pudo ${que}: ${err.message}`); } finally { setBusy(''); }
  };
  const bajarTodo = hacer('descargar', async () => {
    const r = await leerTodo();
    descargar(nombreArchivo('respaldo', church?.name, 'json'), JSON.stringify(r, null, 2));
    const falta = r.faltan.map((x) => NOMBRES[x] || x).join(', ');
    return `✓ Descargado: ${r.datos.people?.length || 0} personas, ${r.datos.asistencia?.length || 0} asistencias, ${r.songs.length} canciones y ${r.events.length} eventos.${falta ? ` No incluye lo que tu perfil no puede ver: ${falta}.` : ''}`;
  });
  const bajarPersonas = hacer('descargar', async () => {
    const r = await leerTodo();
    descargar(nombreArchivo('personas', church?.name, 'csv'), personasCsv(r.datos), 'text/csv;charset=utf-8');
    return `✓ Descargado: ${r.datos.people?.length === 1 ? '1 persona' : `${r.datos.people?.length || 0} personas`}. Ábrelo con Excel.`;
  });
  const restaurar = hacer('restaurar', async (file) => {
    const data = JSON.parse(await file.text());
    if (!window.confirm(`¿Restaurar ${data.songs?.length || 0} canciones y ${data.events?.length || 0} eventos de este respaldo? Las que tengan el mismo id se reemplazan; las demás no se tocan.`)) return '';
    const r = await restoreBackup(data);
    return `✓ Restaurado: ${r.songs} canciones y ${r.events} eventos.`;
  });

  return (
    <div>
      <div className="row gap wrap">
        <button className="btn" disabled={Boolean(busy)} onClick={bajarTodo}><Icon name="download" /> {busy === 'descargar' ? 'Descargando…' : 'Descargar todo'}</button>
        <button className="btn" disabled={Boolean(busy)} onClick={bajarPersonas}><Icon name="users" /> Personas para Excel</button>
        {!soloLectura && <button className="btn" disabled={Boolean(busy)} onClick={() => fileRef.current?.click()}><Icon name="upload" /> {busy === 'restaurar' ? 'Restaurando…' : 'Restaurar canciones y eventos'}</button>}
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) restaurar(f); }} />
      </div>
      <p className="muted small">El archivo lleva datos personales de los hermanos. Guárdalo en un lugar seguro y no lo compartas.</p>
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
