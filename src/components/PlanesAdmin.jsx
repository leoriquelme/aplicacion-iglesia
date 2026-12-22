// Panel Super Admin: encender los planes, precio, cupones, y el plan de cada iglesia.
import { useCallback, useEffect, useState } from 'react';
import { cleanCode } from '../lib/cloud.jsx';
import { aCentavos, describirCupon, estadoPlan, mesesTxt, precioTxt, trasPago, validarCupon } from '../lib/planes.js';
import { activarCupon, borrarCupon, crearCupon, dejarGratis, guardarConfigPlanes, registrarPago, todosLosCupones } from '../lib/ventas.js';
import ConfirmX from './ConfirmX.jsx';

const fecha = (t) => new Date(t).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });
const explicar = (e) => (e.code === 'permission-denied' ? 'Firebase no lo permitió. Revisa que pegaste las reglas nuevas.' : e.message);
const PRECIO_SUGERIDO = 100; // 1 USD: solo rellena el campo la primera vez; vale lo que se guarda en config/planes
const VACIO = { codigo: '', tipo: 'porcentaje', valor: '50', meses: '12', max: '10', hasta: '' };

export function PlanesYCupones({ config, onConfig }) {
  const [precio, setPrecio] = useState('');
  const [cupones, setCupones] = useState(null);
  const [nuevo, setNuevo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (config) setPrecio(String((config.precio || PRECIO_SUGERIDO) / 100)); }, [config]);
  const cargar = useCallback(() => todosLosCupones().then(setCupones).catch((e) => { setCupones([]); setError(explicar(e)); }), []);
  useEffect(() => { cargar(); }, [cargar]);
  if (!config) return null;

  const hacer = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(explicar(e)); } finally { setBusy(false); }
  };
  const guardar = (c) => hacer(async () => { await guardarConfigPlanes(c); onConfig(c); });
  const n = aCentavos(precio);
  const precioOk = n >= 1 && n <= 1000000;
  const cambiar = (k) => (e) => setNuevo({ ...nuevo, [k]: k === 'codigo' ? cleanCode(e.target.value) : e.target.value });
  const crear = (e) => {
    e.preventDefault();
    const c = { ...nuevo, valor: nuevo.tipo === 'monto' ? aCentavos(nuevo.valor) : Number(nuevo.valor), meses: Number(nuevo.meses), max: Number(nuevo.max) };
    const mal = validarCupon(c);
    if (mal) { setError(mal); return; }
    hacer(async () => { await crearCupon(c); setNuevo(null); await cargar(); });
  };

  return (
    <section className="card">
      <h2>Planes y cupones</h2>
      <p style={{ marginTop: 0 }}>
        {config.activo
          ? <><strong>Encendido.</strong> Las iglesias nuevas parten con 30 días de prueba y después pagan.</>
          : <><strong>Apagado.</strong> Las iglesias nuevas son gratis. Enciéndelo cuando puedas cobrar.</>}
        {' '}Las que ya existen siguen gratis.
      </p>
      <div className="row gap wrap" style={{ alignItems: 'center' }}>
        <ConfirmX label={config.activo ? 'Apagar los planes' : 'Encender los planes'} className="btn" disabled={busy || (!config.precio && !precioOk)}
          text={config.activo ? 'Apagar' : 'Encender'} armedText="¿Confirmar?" onConfirm={() => guardar({ precio: config.precio || n, activo: !config.activo })} />
        <label className="row gap" style={{ alignItems: 'center' }}>Precio al mes (USD)
          <input type="number" min="0.01" step="0.01" max="10000" value={precio} onChange={(e) => setPrecio(e.target.value)} style={{ width: '8rem' }} />
        </label>
        <button className="btn" disabled={busy || !precioOk || n === config.precio} onClick={() => guardar({ ...config, precio: n })}>Guardar precio</button>
      </div>

      <h3>Cupones</h3>
      {cupones?.length === 0 && <p className="muted small">Todavía no hay cupones.</p>}
      <div className="super-lista">
        {cupones?.map((c) => (
          <div key={c.codigo} className="row gap wrap" style={{ alignItems: 'center' }}>
            <span className="grow">
              <strong className="codigo">{c.codigo}</strong>{!c.activo && <span className="etiqueta alerta">Pausado</span>}
              <span className="muted small" style={{ display: 'block' }}>{describirCupon(c)} · {c.usos} de {c.max} usos{c.hasta ? ` · hasta el ${fecha(c.hasta.toMillis())}` : ''}</span>
            </span>
            <button className="btn small" disabled={busy} onClick={() => hacer(async () => { await activarCupon(c.codigo, !c.activo); await cargar(); })}>{c.activo ? 'Pausar' : 'Activar'}</button>
            <ConfirmX label={`Borrar el cupón ${c.codigo}`} className="btn small danger ghost" text="Borrar" armedText="¿Borrar?" disabled={busy}
              onConfirm={() => hacer(async () => { await borrarCupon(c.codigo); await cargar(); })} />
          </div>
        ))}
      </div>
      {!nuevo ? <button className="btn" style={{ marginTop: '0.6rem' }} onClick={() => setNuevo(VACIO)}>+ Crear cupón</button> : (
        <form className="nueva-iglesia" onSubmit={crear}>
          <label>Código<input className="code-input" value={nuevo.codigo} onChange={cambiar('codigo')} placeholder="Ej. FUNDADORA" autoFocus /></label>
          <label>Qué regala
            <select value={nuevo.tipo} onChange={cambiar('tipo')}>
              <option value="porcentaje">Porcentaje de descuento</option>
              <option value="monto">Monto fijo de descuento</option>
              <option value="gratis">Meses gratis</option>
            </select>
          </label>
          {nuevo.tipo !== 'gratis' && <label>{nuevo.tipo === 'porcentaje' ? 'Porcentaje' : 'Dólares al mes'}<input type="number" min={nuevo.tipo === 'monto' ? '0.01' : '1'} step={nuevo.tipo === 'monto' ? '0.01' : '1'} value={nuevo.valor} onChange={cambiar('valor')} /></label>}
          <label>{nuevo.tipo === 'gratis' ? 'Cuántos meses gratis' : 'Por cuántos meses'}<input type="number" min="1" max="36" value={nuevo.meses} onChange={cambiar('meses')} /></label>
          <label>Cuántas iglesias lo pueden usar<input type="number" min="1" value={nuevo.max} onChange={cambiar('max')} /></label>
          <label>Se puede usar hasta <span className="muted small">(opcional)</span><input type="date" value={nuevo.hasta} onChange={cambiar('hasta')} /></label>
          <div className="row gap">
            <button className="btn primary" disabled={busy}>Crear cupón</button>
            <button type="button" className="btn ghost" onClick={() => { setNuevo(null); setError(''); }}>Cancelar</button>
          </div>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

/** El plan de una iglesia: hasta cuándo, anotar un pago o dejarla gratis. `hacer` muestra los errores en la fila. */
export function PlanIglesia({ ig, precio, busy, hacer }) {
  const [meses, setMeses] = useState(0);
  const p = ig.planInfo;
  const e = estadoPlan(p);
  const r = meses ? trasPago(p, meses, precio) : null;
  return (
    <div className="small">
      <div className="row gap wrap" style={{ alignItems: 'center' }}>
        <span className="grow">
          Plan: <strong>{!e.limitado ? 'Gratis' : e.vencido ? `Vencido el ${fecha(e.fin)}` : `${p.plan === 'prueba' ? 'Prueba' : 'Pagado'} hasta el ${fecha(e.fin)}`}</strong>
          {p.cupon && ` · Cupón ${p.cupon.codigo}: ${describirCupon(p.cupon)}`}
        </span>
        {precio && <select value={meses} onChange={(ev) => setMeses(Number(ev.target.value))} aria-label={`Anotar pago de ${ig.name}`}>
          <option value={0}>Anotar pago…</option>
          {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{mesesTxt(m)}</option>)}
        </select>}
        {e.limitado && <ConfirmX label={`Dejar gratis a ${ig.name}`} className="btn small ghost" text="Dejar gratis" armedText="¿Gratis para siempre?" disabled={busy} onConfirm={() => hacer(() => dejarGratis(ig.id))} />}
      </div>
      {r && (
        <div className="row gap wrap" style={{ alignItems: 'center', marginTop: '0.4rem' }}>
          <span className="grow">Paga <strong>{precioTxt(r.monto)}</strong> y queda hasta el <strong>{fecha(r.vence)}</strong>.{!e.limitado && ' Deja de ser gratis: al vencer queda de solo lectura.'}</span>
          <button className="btn small primary" disabled={busy} onClick={() => hacer(async () => { await registrarPago(ig.id, p, meses, precio); setMeses(0); })}>Confirmar pago</button>
          <button className="btn small ghost" onClick={() => setMeses(0)}>Cancelar</button>
        </div>
      )}
    </div>
  );
}
