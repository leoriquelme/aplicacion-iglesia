import { useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { cleanCode, randomCode } from '../lib/cloud.jsx';
import Icon from './Icon.jsx';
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
      setMsg(e.message.includes('permission') ? 'No se pudo guardar. Avísale al Dueño de la iglesia.' : `No se pudo guardar: ${e.message}`);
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
