// Planes de las iglesias: prueba, plan pagado y cupones. Solo cálculos (sin Firebase).
//
// En churches/{iglesia}: plan = 'gratis' (o sin campo) | 'prueba' | 'pagado', vence (solo pagado) y
// cupon = { codigo, tipo, valor, meses, at, usados }. Las reglas de Firebase (finPlan) calculan el mismo vencimiento.
// Las iglesias que ya existían no tienen plan: siguen gratis y sin límite.

// Todos los montos van en centavos de dólar (100 = 1 USD), en números enteros. El precio lo pone el Super Admin en config/planes.
export const DIAS_PRUEBA = 30;
export const DIAS_AVISO = 7; // desde cuándo se avisa que el plan está por vencer
const DIA = 86400000;

/** 100 → "1 USD", 50 → "0,50 USD" */
export const precioTxt = (centavos) => {
  const n = Math.round(centavos || 0);
  const decimales = n % 100 ? 2 : 0;
  return `${(n / 100).toLocaleString('es-CL', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })} USD`;
};
export const pesos = precioTxt; // nombre anterior: lo usa la página de inicio (PR #136). Quitar cuando esté publicada.
/** Lo escrito en dólares ("1", "0.5", "0,5") en centavos, o NaN. */
export const aCentavos = (texto) => {
  const t = String(texto ?? '').trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN;
};
const ms = (t) => (t == null ? null : typeof t === 'number' ? t : t.toMillis?.() ?? null);

/** Lo del plan que trae el documento de la iglesia, con las fechas en milisegundos. */
export function planDe(d = {}) {
  return {
    plan: d.plan || 'gratis', createdAt: ms(d.createdAt), vence: ms(d.vence),
    cupon: d.cupon ? { ...d.cupon, at: ms(d.cupon.at) } : null, cuponesUsados: d.cuponesUsados || [],
  };
}

/** Hasta cuándo puede guardar cambios (ms), o null si no tiene límite. */
export function finPlan(p, ahora = Date.now()) {
  if (!p || p.plan === 'gratis') return null;
  // createdAt y at llegan vacíos un instante, mientras Firebase pone la hora.
  const base = p.plan === 'prueba' ? (p.createdAt ?? ahora) + DIAS_PRUEBA * DIA : p.vence ?? 0;
  if (p.cupon?.tipo !== 'gratis') return base;
  return Math.max(base, p.cupon.at ?? ahora) + p.cupon.meses * 30 * DIA;
}

/** { limitado, fin, dias (que quedan), vencido, porVencer } */
export function estadoPlan(p, ahora = Date.now()) {
  const fin = finPlan(p, ahora);
  if (fin === null) return { limitado: false, fin: null, dias: null, vencido: false, porVencer: false };
  const dias = Math.max(0, Math.ceil((fin - ahora) / DIA));
  const vencido = ahora >= fin;
  return { limitado: true, fin, dias, vencido, porVencer: !vencido && dias <= DIAS_AVISO };
}

/** Precio de un mes con el cupón aplicado. */
export function conDescuento(precio, cupon) {
  if (cupon?.tipo === 'porcentaje') return Math.max(0, Math.round(precio * (1 - cupon.valor / 100)));
  if (cupon?.tipo === 'monto') return Math.max(0, precio - cupon.valor);
  return precio;
}
const mesesConDescuento = (cupon) => (!cupon || cupon.tipo === 'gratis' ? 0 : Math.max(0, cupon.meses - (cupon.usados || 0)));

/** Cuánto se paga por varios meses: el descuento dura solo los meses que le quedan al cupón. */
export function totalAPagar(precio, meses, cupon) {
  const rebajados = Math.min(meses, mesesConDescuento(cupon));
  return rebajados * conDescuento(precio, cupon) + (meses - rebajados) * precio;
}

/** Suma meses de calendario (31 de enero + 1 mes = último día de febrero). */
export function sumarMeses(t, meses) {
  const d = new Date(t);
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + meses);
  d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d.getTime();
}

/** Cómo queda la iglesia después de pagar: { monto, vence, cupon (o null si se terminó), terminado } */
export function trasPago(p, meses, precio, ahora = Date.now()) {
  const vence = sumarMeses(Math.max(finPlan(p, ahora) ?? ahora, ahora), meses);
  const monto = totalAPagar(precio, meses, p.cupon);
  if (!p.cupon) return { monto, vence, cupon: null, terminado: '' };
  // Los meses gratis ya quedaron sumados en la fecha: ese cupón se cumplió.
  const usados = (p.cupon.usados || 0) + Math.min(meses, mesesConDescuento(p.cupon));
  const termino = p.cupon.tipo === 'gratis' || usados >= p.cupon.meses;
  return { monto, vence, cupon: termino ? null : { ...p.cupon, usados }, terminado: termino ? p.cupon.codigo : '' };
}

export const mesesTxt = (n) => `${n} ${n === 1 ? 'mes' : 'meses'}`;

/** "50% de descuento por 12 meses" */
export function describirCupon(c) {
  if (!c) return '';
  if (c.tipo === 'gratis') return `${mesesTxt(c.meses)} gratis`;
  return `${c.tipo === 'porcentaje' ? `${c.valor}%` : precioTxt(c.valor)} de descuento por ${mesesTxt(c.meses)}`;
}

/** Por qué no se puede usar un cupón ('' si sirve). */
export function problemaCupon(c, codigosUsados = [], ahora = Date.now()) {
  if (!c) return 'Ese cupón no existe. Revisa que esté bien escrito.';
  if (!c.activo) return 'Ese cupón ya no está disponible.';
  if (ms(c.hasta) !== null && ahora >= ms(c.hasta)) return 'Ese cupón ya venció.';
  if (c.usos >= c.max) return 'Ese cupón ya se usó todas las veces permitidas.';
  if (codigosUsados.includes(c.codigo)) return 'Tu iglesia ya usó ese cupón.';
  return '';
}

/** Revisa lo que se escribió al crear un cupón ('' si está bien). */
export function validarCupon({ codigo, tipo, valor, meses, max }) {
  const entero = (n, min, tope) => Number.isInteger(n) && n >= min && n <= tope;
  if (!/^[A-Z0-9]{4,12}$/.test(codigo || '')) return 'El código lleva entre 4 y 12 letras o números.';
  if (tipo === 'porcentaje' && !entero(valor, 1, 100)) return 'El porcentaje va de 1 a 100.';
  if (tipo === 'monto' && !entero(valor, 1, 1000000)) return 'Escribe el monto del descuento en dólares.';
  if (!entero(meses, 1, 36)) return 'Los meses van de 1 a 36.';
  if (!entero(max, 1, 10000)) return 'Escribe cuántas iglesias lo pueden usar.';
  return '';
}
