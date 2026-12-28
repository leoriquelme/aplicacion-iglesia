import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { nombreTono, pasosCortos, teclasDePiano } from '../lib/tonalidad.js';

const TRASTES = [0, 1, 2, 3, 4, 5, 6, 7];

/** Hoja para elegir el tono en un piano y el capo en un mástil de guitarra. Se aplica al instante. */
export default function TonoYCapo({ tono, steps, capo, notation, fijo, onTono, onCapo, onCerrar }) {
  const mastil = useRef(null);
  const nombre = (n) => nombreTono(tono, n, notation);
  const actual = pasosCortos(steps);
  const ponerCapo = (e) => {
    const r = mastil.current.getBoundingClientRect();
    const traste = Math.max(0, Math.min(7, Math.floor(((e.clientX - r.left) / r.width) * 8)));
    if (traste !== capo) onCapo(traste);
  };
  return createPortal(
    <div className="hoja-fondo tono-fondo" data-app="adora" role="dialog" aria-modal="true" aria-label="Tono y capo"
      onClick={onCerrar} onKeyDown={(e) => { if (e.key === 'Escape') onCerrar(); }}>
      <div className="hoja-abajo tono-hoja" onClick={(e) => e.stopPropagation()}>
        <div className="tono-cabeza">
          <h2>{tono ? <>Suena en {nombre(steps)}</> : 'Capo'}</h2>
          {tono && !fijo && actual !== 0 && <button type="button" className="tono-original" onClick={() => onTono(0)}>Volver a {nombre(0)}</button>}
          <button type="button" className="tono-listo" onClick={onCerrar} autoFocus>Listo</button>
        </div>
        {!tono && <p className="muted small tono-nota">Esta canción no tiene tono elegido.</p>}
        {fijo && <p className="muted small tono-nota">El tono lo fija el servicio “{fijo}”. Tú eliges tu capo.</p>}
        {tono && !fijo && (
          <div className="piano" role="group" aria-label="Tono">
            {teclasDePiano(tono, notation).map((t) => (
              <button key={t.steps} type="button" className={`piano-tecla ${t.lugar ? 'negra' : ''}`} style={t.lugar && { left: `${(t.lugar / 7) * 100}%` }}
                aria-pressed={t.steps === actual} aria-label={`${t.nombre}${t.steps === 0 ? ', original' : ''}`} onClick={() => onTono(t.steps)}>
                {t.steps === 0 && <i aria-hidden="true" />}
                {t.nombre}
              </button>
            ))}
          </div>
        )}
        <p className="tono-capo-texto">{!capo ? 'Sin capo' : <>Capo {capo}{tono && <>, tocas como en <b>{nombre(steps - capo)}</b></>}</>}</p>
        {/* El mástil es para el dedo o el mouse; con teclado o lector de pantalla se usan los botones de abajo. */}
        <div className="mastil" ref={mastil} aria-hidden="true"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ponerCapo(e); }}
          onPointerMove={(e) => { if (e.buttons) ponerCapo(e); }}>
          {TRASTES.map((t) => <span key={t} className="traste">{[3, 5, 7].includes(t) && <i />}</span>)}
          {capo > 0 && <span className="mastil-capo" style={{ left: `${((capo + 0.5) / 8) * 100}%` }} />}
        </div>
        <div className="mastil-formas" role="group" aria-label="Capo">
          {TRASTES.map((t) => (
            <button key={t} type="button" aria-pressed={t === capo} aria-label={t ? `Capo ${t}` : 'Sin capo'} onClick={() => onCapo(t)}>
              <small>{t || 'Sin'}</small>{tono && nombre(steps - t)}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
