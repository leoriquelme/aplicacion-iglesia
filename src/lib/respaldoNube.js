// Leer y volver a cargar el respaldo en Firebase. Recibe `db` para poder probarlo contra el emulador.
import { Timestamp, collection, doc, getDocFromServer, getDocsFromServer, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { COLECCIONES, MAX_ESCRITURAS, aTexto, armarRespaldo, compararRespaldo, deTexto, enLotes } from './respaldo.js';

/** Se lee siempre del servidor: la copia del teléfono puede estar incompleta y el respaldo parecería bueno. */
async function leer(db, churchId, colecciones) {
  const datos = {}; const sinPermiso = [];
  await Promise.all(colecciones.map(async (c) => {
    try {
      const s = await getDocsFromServer(collection(db, 'churches', churchId, c.id));
      datos[c.id] = Object.fromEntries(s.docs.map((d) => [d.id, aTexto(d.data())]));
    } catch (e) {
      if (e.code !== 'permission-denied') throw e;
      sinPermiso.push(c.id);
    }
  }));
  return { datos, sinPermiso };
}

export async function crearRespaldo(db, churchId) {
  const [iglesia, { datos, sinPermiso }] = await Promise.all([
    getDocFromServer(doc(db, 'churches', churchId)), leer(db, churchId, COLECCIONES),
  ]);
  return armarRespaldo({ iglesia: { ...aTexto(iglesia.data()), id: churchId }, datos, sinPermiso });
}

/** Qué cambiaría si se carga este respaldo. No escribe nada. */
export async function revisarRespaldo(db, churchId, respaldo, myUid) {
  const cols = COLECCIONES.filter((c) => c.id === 'members' || (c.cargar !== false && respaldo.datos[c.id]));
  const [iglesia, { datos }] = await Promise.all([getDocFromServer(doc(db, 'churches', churchId)), leer(db, churchId, cols)]);
  return { ...compararRespaldo(respaldo, datos, { myUid }), faltaLogo: Boolean(respaldo.logo) && !iglesia.data()?.logo };
}

/**
 * Carga los cambios. reemplazar: también vuelve atrás lo que está distinto (si no, solo lo que falta).
 * Si se corta, se puede repetir: lo ya cargado no se vuelve a escribir.
 */
export async function cargarRespaldo(db, churchId, { cambios, faltaLogo }, respaldo, { reemplazar = false, avance = () => {} } = {}) {
  const todos = cambios.filter((c) => c.falta || reemplazar);
  const ahora = todos.slice(0, MAX_ESCRITURAS);
  const ref = (c) => doc(db, 'churches', churchId, c.col, c.id);
  const dato = (c) => deTexto(c.data, (ms) => Timestamp.fromMillis(ms));
  const fallas = {};
  let hechos = 0;
  const uno = async (c) => {
    try {
      await setDoc(ref(c), dato(c));
      hechos++;
    } catch (e) {
      if (e.code !== 'permission-denied' && e.code !== 'invalid-argument') throw e;
      fallas[c.col] = (fallas[c.col] || 0) + 1;
    }
    avance(hechos, ahora.length);
  };

  for (const col of COLECCIONES) {
    const suyos = ahora.filter((c) => c.col === col.id);
    if (col.unoPorUno) {
      for (let i = 0; i < suyos.length; i += 25) await Promise.all(suyos.slice(i, i + 25).map(uno));
      continue;
    }
    for (const lote of enLotes(suyos)) {
      const b = writeBatch(db);
      lote.forEach((c) => b.set(ref(c), dato(c)));
      try {
        await b.commit();
        hechos += lote.length;
        avance(hechos, ahora.length);
      } catch (e) {
        // Un solo dato que las reglas no aceptan bota el envío completo: se cargan de a uno para salvar el resto.
        if (e.code !== 'permission-denied' && e.code !== 'invalid-argument') throw e;
        for (const c of lote) await uno(c);
      }
    }
    // Volver a ligar la ficha con la cuenta de quien sigue siendo parte de la iglesia.
    for (const c of suyos.filter((x) => x.despues)) {
      await updateDoc(ref(c), c.despues).catch((e) => { if (e.code !== 'permission-denied' && e.code !== 'not-found') throw e; });
    }
  }
  if (faltaLogo) await updateDoc(doc(db, 'churches', churchId), { logo: respaldo.logo }).catch(() => {});
  return { hechos, fallas, pendientes: todos.length - ahora.length };
}
