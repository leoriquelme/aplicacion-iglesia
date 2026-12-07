import { useEffect, useRef, useState } from 'react';
import { CUERDAS_GUITARRA, detectarFrecuencia, nombreNota, notaDeFrecuencia } from '../lib/afinador.js';

// Afinador con el micrófono del teléfono. Solo escucha mientras está encendido; nada sale del equipo.
export default function Afinador({ notacion = 'americano' }) {
  const [estado, setEstado] = useState('apagado'); // apagado | escuchando | error
  const [lectura, setLectura] = useState(null);
  const recursos = useRef(null);

  const apagar = () => {
    const r = recursos.current;
    recursos.current = null;
    if (!r) return;
    cancelAnimationFrame(r.frame);
    r.stream.getTracks().forEach((t) => t.stop());
    r.ctx.close().catch(() => {});
  };

  useEffect(() => apagar, []);

  const encender = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const analizador = ctx.createAnalyser();
      analizador.fftSize = 4096;
      ctx.createMediaStreamSource(stream).connect(analizador);
      const buf = new Float32Array(analizador.fftSize);
      const r = { stream, ctx, frame: 0, ultimo: 0, suave: null };
      recursos.current = r;
      setEstado('escuchando');
      const paso = (t) => {
        if (recursos.current !== r) return;
        if (t - r.ultimo > 90) {
          r.ultimo = t;
          analizador.getFloatTimeDomainData(buf);
          const hz = detectarFrecuencia(buf, ctx.sampleRate);
          if (hz) {
            // Suaviza un poco para que la aguja no tiemble.
            r.suave = r.suave && Math.abs(Math.log2(hz / r.suave)) < 0.03 ? r.suave * 0.6 + hz * 0.4 : hz;
            setLectura({ hz: r.suave, ...notaDeFrecuencia(r.suave), at: t });
          } else {
            setLectura((l) => (l && t - l.at > 1500 ? null : l));
          }
        }
        r.frame = requestAnimationFrame(paso);
      };
      r.frame = requestAnimationFrame(paso);
    } catch {
      apagar();
      setEstado('error');
    }
  };

  const escuchando = estado === 'escuchando';
  const cents = lectura?.cents ?? 0;
  const afinado = lectura && Math.abs(cents) <= 5;
  const pista = !lectura ? 'Toca una cuerda' : afinado ? 'Afinado' : cents < 0 ? 'Sube un poco' : 'Baja un poco';

  return (
    <div className="afinador">
      <div className={`afinador-esfera${afinado ? ' afinado' : ''}${escuchando ? '' : ' quieto'}`}>
        <div className="afinador-nota" aria-live="polite">
          {lectura ? nombreNota(lectura.nota, notacion) : '–'}
          {lectura && <sub>{lectura.octava}</sub>}
        </div>
        <div className="afinador-escala" aria-hidden="true">
          <span className="afinador-centro" />
          <span className="afinador-aguja" style={{ left: `${50 + Math.max(-50, Math.min(50, cents))}%` }} />
        </div>
        <div className="afinador-pista">
          {escuchando ? pista : 'Apagado'}
          {lectura && <span className="muted"> · {cents > 0 ? '+' : ''}{cents} · {lectura.hz.toFixed(1)} Hz</span>}
        </div>
      </div>
      <p className="muted afinador-cuerdas">
        Guitarra: {CUERDAS_GUITARRA.map((c) => nombreNota(c.slice(0, -1), notacion)).join(' · ')}
      </p>
      {estado === 'error' && (
        <p className="error">No se pudo usar el micrófono. Revisa que la app tenga permiso para usarlo.</p>
      )}
      <button className={`btn${escuchando ? '' : ' primary'}`} onClick={() => (escuchando ? (apagar(), setEstado('apagado'), setLectura(null)) : encender())}>
        {escuchando ? 'Apagar' : 'Encender micrófono'}
      </button>
      <p className="muted small">Solo escucha mientras está encendido. Nada se graba ni se envía.</p>
    </div>
  );
}
