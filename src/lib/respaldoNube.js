// Leer y volver a escribir los datos de la iglesia en Firebase para el respaldo.
import { Timestamp, collection, doc, getDocsFromServer, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { ACCION_RESPALDO, COLECCIONES } from './respaldo.js';

const POR_ENVIO = 100; // las fotos pesan: más de esto podría pasar el máximo de Firebase por envío (10 MB)
const A_LA_VEZ = 20;

// Las fechas de Firebase no son texto: se anotan como { __fecha: milisegundos }.
const aTexto = (x) => {
  if (x instanceof Timestamp) return { __fecha: x.toMillis() };
  if (Array.isArray(x)) return x.map(aTexto);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, aTexto(v)]));
  return x;
};
const deTexto = (x) => {
  if (Array.isArray(x)) return x.map(deTexto);
  if (x && typeof x === 'object') {
    if (typeof x.__fecha === 'number') return Timestamp.fromMillis(x.__fecha);
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deTexto(v)]));
  }
  return x;
};

/**
 * Lee las colecciones directo de Firebase (no de la copia del teléfono, que puede estar incompleta).
 * Si una sola falla, falla todo: un respaldo a medias sin avisar es peor que ninguno.
 */
export async function leerIglesia(db, churchId, { verNotas = false, dueno = false, soloRestaurables = false } = {}) {
  const cuales = COLECCIONES.filter((c) => (!c.soloNotas || verNotas) && (!c.soloDueno || dueno) && (!soloRestaurables || c.restaura || c.id === 'members'));
  const partes = await Promise.all(cuales.map(async (c) => {
    const s = await getDocsFromServer(collection(db, 'churches', churchId, c.id));
    return [c.id, Object.fromEntries(s.docs.map((d) => [d.id, aTexto(d.data())]))];
  }));
  return Object.fromEntries(partes);
}

/** Escribe el plan de planRestaurar. Devuelve { escritos, fallas: [{ coleccion, id, error }] }. */
export async function escribirPlan(db, churchId, plan, onAvance = () => {}) {
  let escritos = 0; const fallas = [];
  const ref = (c, id) => doc(db, 'churches', churchId, c, id);
  const uno = async (c, [id, d]) => {
    try { await setDoc(ref(c, id), deTexto(d)); escritos += 1; } catch (e) { fallas.push({ coleccion: c, id, error: e?.code || String(e) }); }
  };
  for (const g of plan) {
    // De a uno: en un envío conjunto, Firebase limita cuántas personas y eventos puede revisar.
    const paso = g.unoAUno ? A_LA_VEZ : POR_ENVIO;
    for (let i = 0; i < g.docs.length; i += paso) {
      const tanda = g.docs.slice(i, i + paso);
      if (g.unoAUno) await Promise.all(tanda.map((x) => uno(g.id, x)));
      else {
        try {
          const b = writeBatch(db);
          tanda.forEach(([id, d]) => b.set(ref(g.id, id), deTexto(d)));
          await b.commit();
          escritos += tanda.length;
        } catch {
          // Una ficha que Firebase no acepta no debe frenar a las demás.
          await Promise.all(tanda.map((x) => uno(g.id, x)));
        }
      }
      onAvance(escritos + fallas.length);
    }
    await Promise.all(g.ligar.filter(([id]) => !fallas.some((f) => f.coleccion === g.id && f.id === id)).map(async ([id, d]) => {
      try { await updateDoc(ref(g.id, id), d); } catch (e) { fallas.push({ coleccion: g.id, id, error: e?.code || String(e) }); }
    }));
  }
  return { escritos, fallas };
}

/** Cuándo se hizo el último respaldo, en cualquier equipo (solo el Dueño puede leer el registro). 0 = nunca. */
export async function ultimoRespaldo(db, churchId) {
  const s = await getDocsFromServer(query(collection(db, 'churches', churchId, 'registro'), where('accion', '==', ACCION_RESPALDO)));
  return s.docs.reduce((m, d) => Math.max(m, d.data().at || 0), 0);
}
