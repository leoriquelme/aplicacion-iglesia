// Evento nuevo a medio armar: se guarda al abrir una de sus canciones, para seguir armándolo al volver.
// Dura mientras la app esté abierta y se borra al retomarlo.
const CLAVE = 'cancionero-evento-nuevo';

export function guardarEventoNuevo(evento) {
  try { sessionStorage.setItem(CLAVE, JSON.stringify(evento)); } catch { /* sin almacenamiento */ }
}

/** El evento guardado (sin id: lo recibe al crearse), o null si no hay. */
export function leerEventoNuevo() {
  try {
    const e = JSON.parse(sessionStorage.getItem(CLAVE));
    return Array.isArray(e?.items) ? e : null;
  } catch { return null; }
}

export function borrarEventoNuevo() {
  try { sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}
