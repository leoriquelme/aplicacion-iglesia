// Plan de la iglesia (solo el Dueño): cuánto le queda, usar un cupón y pedir el link de pago.
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { cleanCode, enviarSugerencia } from '../lib/cloud.jsx';
import { conDescuento, describirCupon, estadoPlan, mesesTxt, precioTxt, totalAPagar } from '../lib/planes.js';
import { leerConfigPlanes, usarCupon } from '../lib/ventas.js';

const fecha = (t) => new Date(t).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });

export default function Plan() {
  const { plan, church, churchId, me, esDuenoReal } = useStore();
  const [precio, setPrecio] = useState(null);
  const [codigo, setCodigo] = useState('');
  const [meses, setMeses] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pedido, setPedido] = useState(false);
  useEffect(() => { leerConfigPlanes().then((c) => setPrecio(c.precio)); }, []);
  const e = estadoPlan(plan);
  if (!esDuenoReal || !e.limitado) return <Navigate to="/iglesia" replace />;

  const hacer = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (er) { setError(er.code === 'permission-denied' ? 'No se pudo usar. Revisa el cupón e inténtalo de nuevo.' : er.message); } finally { setBusy(false); }
  };
  const aplicar = (ev) => { ev.preventDefault(); hacer(async () => { await usarCupon(churchId, codigo, plan.cuponesUsados); setCodigo(''); }); };
  const total = precio ? totalAPagar(precio, meses, plan.cupon) : 0;
  const pedir = () => hacer(async () => {
    await enviarSugerencia({ text: `PAGO: quiero el link para pagar ${mesesTxt(meses)}: ${precioTxt(total)}.${plan.cupon ? ` Cupón ${plan.cupon.codigo}.` : ''}`, name: me?.name, churchId, churchName: church?.name });
    setPedido(true);
  });
  const rebajado = precio && conDescuento(precio, plan.cupon);

  return (
    <div className="page cg cg-stack">
      <h1>Plan y cupones</h1>
      <section className="card">
        <h2>{e.vencido ? 'Plan vencido' : plan.plan === 'prueba' ? 'Prueba gratis' : 'Plan activo'}</h2>
        <p style={{ margin: 0 }}>
          {e.vencido ? <>Venció el {fecha(e.fin)}. Pueden ver y descargar todo; para volver a guardar cambios, paga el plan.</>
            : <>Hasta el <strong>{fecha(e.fin)}</strong> ({e.dias} {e.dias === 1 ? 'día' : 'días'}).</>}
        </p>
      </section>

      <section className="card">
        <h2>Cupón</h2>
        {plan.cupon ? (
          <p style={{ margin: 0 }}><span className="codigo">{plan.cupon.codigo}</span> · {describirCupon(plan.cupon)}{plan.cupon.usados ? ` (van ${plan.cupon.usados})` : ''}</p>
        ) : (
          <form className="row gap wrap" onSubmit={aplicar}>
            <input className="code-input" value={codigo} onChange={(ev) => { setCodigo(cleanCode(ev.target.value)); setError(''); }} placeholder="Ej. FUNDADORA" aria-label="Código del cupón" autoCapitalize="characters" autoComplete="off" style={{ width: '12rem' }} />
            <button className="btn primary" disabled={busy || codigo.length < 4}>Usar cupón</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2>Pagar</h2>
        {precio && <p style={{ marginTop: 0 }}>Precio: {rebajado !== precio && <s className="muted">{precioTxt(precio)}</s>} <strong>{precioTxt(rebajado)}</strong> al mes, IVA incluido.</p>}
        {pedido ? <p role="status" style={{ margin: 0 }}>✓ Recibimos tu pedido. Te enviaremos el link de pago a tu correo.</p> : (
          <div className="row gap wrap" style={{ alignItems: 'center' }}>
            <select value={meses} onChange={(ev) => setMeses(Number(ev.target.value))} aria-label="Cuántos meses">
              {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{mesesTxt(m)}</option>)}
            </select>
            <button className="btn primary" disabled={busy || !precio} onClick={pedir}>Pedir link de pago por {precioTxt(total)}</button>
          </div>
        )}
      </section>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
