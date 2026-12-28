import { useEffect, useState } from 'react';
import { cancionesEjemplo } from '../data/ejemplos.js';
import { limpio, lineaQueCoincide } from './buscar.js';

// "La comunidad" son las canciones que cada iglesia compartió por su cuenta (colección library).

/** Lo que acepta quien agrega una letra. Queda guardado tal cual en su registro (registroCanciones). */
export const DECLARACION = 'Sé que esta letra puede ser de otra persona y me hago responsable de agregarla. Cualquiera con cuenta en la app podrá verla, con mi nombre.';

const MINIMO = 3; // letras escritas antes de buscar mientras se agrega una canción
const VIGENCIA = 5 * 60 * 1000;
const guardadas = new WeakMap(); // función que las baja (una por iglesia) → { at, promesa }

/** Baja las canciones de la comunidad y las recuerda unos minutos, para no leerlas de nuevo en cada búsqueda. */
export function cargarComunidad(bajar, ahora = Date.now()) {
  const g = guardadas.get(bajar);
  if (g && ahora - g.at < VIGENCIA) return g.promesa;
  const promesa = bajar();
  guardadas.set(bajar, { at: ahora, promesa });
  promesa.catch(() => guardadas.delete(bajar));
  return promesa;
}

/** { items, error }: items es null mientras carga. No baja nada hasta que `activa` sea verdadero. */
export function useComunidad(bajar, activa = true) {
  const [estado, setEstado] = useState({ items: null, error: '' });
  useEffect(() => {
    if (!bajar || !activa) return undefined;
    let vigente = true;
    cargarComunidad(bajar).then(
      (items) => vigente && setEstado({ items, error: '' }),
      (e) => vigente && setEstado({ items: null, error: e.message }),
    );
    return () => { vigente = false; };
  }, [bajar, activa]);
  return estado;
}

export const alcanzaParaBuscar = (texto) => limpio(texto || '').length >= MINIMO;

/** Mismo título, sin contar tildes, mayúsculas ni signos. */
export const mismoTitulo = (a, b) => limpio(a || '') === limpio(b || '');

/** El título empieza con lo escrito. */
export const empiezaIgual = (titulo, texto) => limpio(titulo || '').startsWith(limpio(texto || ''));

const porTitulo = (a, b) => a.title.localeCompare(b.title, 'es', { numeric: true });

/** Canciones cuyo título y autor tienen todas las palabras escritas. Primero las que empiezan igual. */
export function parecidas(items, texto) {
  if (!alcanzaParaBuscar(texto)) return [];
  const q = limpio(texto);
  const palabras = q.split(' ');
  const empieza = (x) => empiezaIgual(x.title, q);
  return items
    .filter((x) => { const t = limpio(`${x.title} ${x.author || ''}`); return palabras.every((p) => t.includes(p)); })
    .sort((a, b) => empieza(b) - empieza(a) || porTitulo(a, b));
}

/** Búsqueda completa: título, autor, iglesia o una frase de la letra (que queda en `linea`). */
export function buscarEnComunidad(items, texto) {
  const q = limpio(texto || '');
  if (!q) return [...items].sort(porTitulo);
  const palabras = q.split(' ');
  return items
    .map((x) => {
      const t = limpio(`${x.title} ${x.author || ''} ${x.churchName || ''}`);
      return palabras.every((p) => t.includes(p)) ? x : { ...x, linea: lineaQueCoincide(x.content, q) };
    })
    .filter((x) => x.linea !== '')
    .sort((a, b) => Boolean(a.linea) - Boolean(b.linea) || porTitulo(a, b));
}

/** Suma los himnos de dominio público que trae la app, salvo los que alguna iglesia ya compartió. */
export function conHimnos(items) {
  const himnos = cancionesEjemplo.map((h) => ({ ...h, churchName: 'Himno clásico' }));
  return [...items, ...himnos.filter((h) => !items.some((x) => mismoTitulo(x.title, h.title)))];
}

/** ¿La copia compartida quedó distinta de la canción? */
export const compartidaAtrasada = (copia, song) => copia.title !== song.title || copia.content !== (song.content || '')
  || (copia.author || '') !== (song.author || '') || (copia.key || '') !== (song.key || '')
  || (copia.order || []).join('|') !== (song.order || []).join('|');

/** La copia que se guarda en mi lista. */
export function copiaDeComunidad(x, ahora = Date.now()) {
  return {
    title: x.title, author: x.author || '', key: x.key || '', content: x.content || '',
    ...(x.order?.length ? { order: x.order } : {}),
    copiedFrom: { church: x.churchName, ...(x.sharedBy ? { por: x.sharedBy } : {}), at: ahora },
  };
}
