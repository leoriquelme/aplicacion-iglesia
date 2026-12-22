// Planes, cupones y pagos en Firebase. Los cálculos están en planes.js.
//   config/planes                    { activo, precio }  ← precio en centavos de dólar; lo cambia el Super Admin. Apagado: las iglesias nuevas son gratis.
//   cupones/{CODIGO}                 { tipo, valor, meses, max, usos, hasta, activo, creadoEn, ultima }
//   churches/{iglesia}/pagos/{id}    { at, meses, monto, cupon, vence }  ← los anota el Super Admin; los ve el Dueño
import {
  Timestamp, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, increment, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { problemaCupon, trasPago } from './planes.js';

const configRef = () => doc(db, 'config', 'planes');
const cuponRef = (codigo) => doc(db, 'cupones', codigo);
const iglesiaRef = (id) => doc(db, 'churches', id);

/** { activo, precio }. precio = null si el Super Admin aún no lo pone. Si no se puede leer (sin internet o reglas antiguas), los planes están apagados. */
export async function leerConfigPlanes() {
  const d = (await getDoc(configRef()).catch(() => null))?.data();
  return { activo: d?.activo === true, precio: d?.precio || null };
}
export const guardarConfigPlanes = ({ activo, precio }) => setDoc(configRef(), { activo, precio });

export async function todosLosCupones() {
  const s = await getDocs(collection(db, 'cupones'));
  return s.docs.map((d) => ({ ...d.data(), codigo: d.id })).sort((a, b) => (b.creadoEn || 0) - (a.creadoEn || 0));
}
/** `hasta`: 'AAAA-MM-DD' (sirve todo ese día) o ''. */
export async function crearCupon({ codigo, tipo, valor, meses, max, hasta }) {
  if ((await getDoc(cuponRef(codigo))).exists()) throw new Error('Ya existe un cupón con ese código.');
  await setDoc(cuponRef(codigo), {
    tipo, valor: tipo === 'gratis' ? 0 : valor, meses, max, usos: 0, activo: true, creadoEn: Date.now(),
    hasta: hasta ? Timestamp.fromDate(new Date(`${hasta}T23:59:59`)) : null,
  });
}
export const activarCupon = (codigo, activo) => updateDoc(cuponRef(codigo), { activo });
export const borrarCupon = (codigo) => deleteDoc(cuponRef(codigo));

/** El Dueño usa un cupón: queda en su iglesia y se cuenta el uso, las dos cosas juntas. */
export async function usarCupon(churchId, codigo, cuponesUsados) {
  const s = await getDoc(cuponRef(codigo));
  const c = s.exists() ? { ...s.data(), codigo } : null;
  const problema = problemaCupon(c, cuponesUsados);
  if (problema) throw new Error(problema);
  const b = writeBatch(db);
  b.update(iglesiaRef(churchId), { cupon: { codigo, tipo: c.tipo, valor: c.valor, meses: c.meses, at: serverTimestamp() } });
  b.update(cuponRef(codigo), { usos: increment(1), ultima: churchId });
  await b.commit();
}

/** Super Admin: anota un pago, corre el vencimiento y descuenta los meses del cupón. */
export async function registrarPago(churchId, plan, meses, precio) {
  const r = trasPago(plan, meses, precio);
  const b = writeBatch(db);
  b.update(iglesiaRef(churchId), {
    plan: 'pagado', vence: Timestamp.fromMillis(r.vence), cupon: r.cupon ? { ...r.cupon, at: Timestamp.fromMillis(r.cupon.at) } : deleteField(),
    ...(r.terminado ? { cuponesUsados: arrayUnion(r.terminado) } : {}),
  });
  b.set(doc(collection(iglesiaRef(churchId), 'pagos')), { at: Date.now(), meses, monto: r.monto, cupon: plan.cupon?.codigo || '', vence: r.vence });
  await b.commit();
  return r;
}
/** Super Admin: la iglesia queda gratis y sin vencimiento. */
export const dejarGratis = (churchId) => updateDoc(iglesiaRef(churchId), { plan: 'gratis', vence: deleteField(), cupon: deleteField() });
