// Guardar sin quedarse esperando. Sin internet, Firestore anota el cambio en el equipo al instante y lo envía
// cuando vuelve la señal, pero su promesa no termina hasta entonces: quien la espera deja la pantalla pegada.

/** Lo que se espera la respuesta de Firebase antes de seguir (con señal casi siempre llega mucho antes). */
export const ESPERA = 4000;
const SIN_RED = 300;

/**
 * Espera a que se guarde, pero no más de unos segundos: después sigue, porque el cambio ya quedó anotado en el equipo.
 * Si Firebase lo rechaza a tiempo, falla igual que siempre. Si lo rechaza después, avisa con `alFallar(error)`.
 */
export function sinEspera(promesa, alFallar = () => {}, ms = globalThis.navigator?.onLine === false ? SIN_RED : ESPERA) {
  let siguio = false;
  promesa.catch((e) => { if (siguio) alFallar(e); });
  return new Promise((listo, fallo) => {
    const t = setTimeout(() => { siguio = true; listo(undefined); }, ms);
    promesa.then((v) => { clearTimeout(t); listo(v); }, (e) => { clearTimeout(t); fallo(e); });
  });
}
