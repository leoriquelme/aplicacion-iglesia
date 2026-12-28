// Quienes ya no están en la iglesia pero dejaron datos: salieron por su cuenta o los quitó el Administrador.
import { nombreDe } from './datos.jsx';

/** Dónde pueden quedar datos de alguien, además de su ficha visible (people), y cómo se le dice en pantalla. */
export const DONDE_QUEDAN = [
  ['fichas', 'ficha privada'], ['cuentas', 'correo'], ['directorio', 'teléfono en el directorio'], ['estadoPersonas', 'estado'], ['clasificacionPersonas', 'tipo de asistencia'],
];

/**
 * people, members, fichas, cuentas…: Map(clave → datos), tal como están en Firebase.
 * Una persona sin cuenta (uid vacío) nunca "salió": la agregó la iglesia. Devuelve [{ key, nombre, correo, datos }].
 */
export function quienesSalieron({ people, members, ...resto }) {
  // Sin la lista de miembros no se sabe quién salió: mejor no mostrar a nadie que ofrecer borrar a todos.
  if (!members?.size) return [];
  const claves = new Set([...people].filter(([, p]) => p.uid).map(([k]) => k));
  DONDE_QUEDAN.forEach(([col]) => resto[col]?.forEach((_, k) => { if (!people.has(k)) claves.add(k); }));
  return [...claves].filter((k) => !members.has(k)).map((key) => {
    const p = people.get(key); const cuenta = resto.cuentas?.get(key); const ficha = resto.fichas?.get(key);
    return {
      key, nombre: (p && nombreDe(p)) || cuenta?.nombre || '', correo: cuenta?.email || ficha?.email || '',
      datos: DONDE_QUEDAN.filter(([col]) => resto[col]?.has(key)).map(([, l]) => l),
    };
  }).sort((a, b) => (a.nombre || 'zz').localeCompare(b.nombre || 'zz'));
}
