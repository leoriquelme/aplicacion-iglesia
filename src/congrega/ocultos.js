// Datos de la ficha visible (people/) que no deben verse cuando alguien está inactivo o falleció.
// Se guardan en la ficha privada (fichas/{key}.ocultos) y vuelven a la visible si se reactiva.
export const CAMPOS_OCULTOS = ['birthday', 'aniversarioMD', 'teams'];

/** La persona inactiva como la ven el Pastor y el Administrador: con lo guardado aparte. */
export const conOcultos = (p, ficha) => ({ ...(ficha?.ocultos || {}), ...p });

/**
 * Qué cambiar para que la ficha visible corresponda al estado de la persona; null si ya está bien.
 * { quitar: campos a borrar de la visible, poner: campos a devolverle, guardar: nuevo `ocultos` (null = borrarlo) }
 */
export function cambioVisible(p, ficha, inactivo) {
  const ocultos = ficha?.ocultos;
  if (inactivo) {
    const quitar = CAMPOS_OCULTOS.filter((x) => p[x] !== undefined);
    if (!quitar.length) return null;
    // Lo que está en la visible es lo último que se guardó: manda sobre lo oculto.
    return { quitar, poner: {}, guardar: { ...ocultos, ...Object.fromEntries(quitar.map((x) => [x, p[x]])) } };
  }
  if (!ocultos) return null;
  const poner = Object.fromEntries(CAMPOS_OCULTOS.filter((x) => p[x] === undefined && ocultos[x] !== undefined).map((x) => [x, ocultos[x]]));
  return { quitar: [], poner, guardar: null };
}
