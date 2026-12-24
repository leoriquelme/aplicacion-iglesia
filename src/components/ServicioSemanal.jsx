import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { DIAS, servicioValido, textoServicio } from '../lib/servicio.js';
import Icon from './Icon.jsx';
import { FilaAbre } from './Comunicacion.jsx';

/** Día y hora del servicio principal: la app crea solo el de cada semana (solo el Administrador lo cambia). */
export function ServicioSemanal() {
  const { can, church, soloLectura, guardarServicio } = useStore();
  const [borrador, setBorrador] = useState(null); // null = sin tocar: se muestra lo guardado
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState('');
  const actual = church?.servicio;
  if (!can?.users || soloLectura || !guardarServicio || !actual) return null;
  const v = borrador || actual;
  const cambiar = (c) => { setBorrador({ dia: v.dia, hora: v.hora, ...c }); setMsg(''); };
  const igual = actual.elegido && v.dia === actual.dia && v.hora === actual.hora;

  const guardar = async () => {
    setOcupado(true);
    try {
      const { quedo } = await guardarServicio({ dia: v.dia, hora: v.hora });
      setBorrador(null);
      setMsg(quedo
        ? '✓ Guardado. El servicio que ya estaba creado para esta semana tiene canciones, notas o personas anotadas, así que no se movió: si hace falta, cámbialo en Adora → Eventos.'
        : '✓ Guardado. La app creará el servicio de cada semana en ese día y hora.');
    } catch (e) {
      setMsg(e.code === 'permission-denied' ? 'No se pudo guardar. Avísale al Dueño de la iglesia.' : `No se pudo guardar: ${e.message}`);
    }
    setOcupado(false);
  };

  return (
    <FilaAbre label={<><Icon name="calendar" /> Día del servicio</>} valor={textoServicio(actual)}>
      <p style={{ marginTop: 0 }}>La app crea sola el Servicio de Adoración de cada semana en este día y hora.</p>
      <div className="row gap wrap">
        <select value={v.dia} onChange={(e) => cambiar({ dia: Number(e.target.value) })} aria-label="Día del servicio" style={{ width: 'auto' }}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <option key={d} value={d}>{DIAS[d]}</option>)}
        </select>
        <input type="time" value={v.hora} onChange={(e) => cambiar({ hora: e.target.value })} aria-label="Hora del servicio" style={{ width: 'auto' }} />
        <button type="button" className="btn primary" disabled={ocupado || igual || !servicioValido(v)} onClick={guardar}>Guardar</button>
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
    </FilaAbre>
  );
}
