// Mis datos en la iglesia abierta: churches/{c}/fichas/{mi uid}. Los ven solo la misma persona, el Administrador y los Pastores.
// La fecha de nacimiento es una sola: vive en mi cuenta y en mi ficha, y siempre se guardan juntas.
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { registrar } from '../congrega/estacion.jsx';

export const CAMPOS_CONTACTO = [
  ['telefono', 'Celular', 'tel'], ['email', 'Correo de contacto', 'email'], ['direccion', 'Dirección', 'text'], ['comuna', 'Comuna', 'text'], ['region', 'Región', 'text'],
  ['aniversario', 'Aniversario de matrimonio', 'date'],
];

/** La fecha que se muestra: la de mi ficha (la que ve la iglesia) y, si no hay, la de mi cuenta. */
export const miNacimiento = (ficha, cuenta) => ficha?.fechaNacimiento || cuenta?.birthDate || '';

/** Qué cambió entre mi ficha y el formulario. Devuelve { datos, cambios } listos para guardar. */
export function cambiosDeMisDatos(d, f, hoy) {
  const datos = Object.fromEntries(CAMPOS_CONTACTO.map(([k]) => [k, (f[k] || '').trim()]).concat([['genero', f.genero || ''], ['estadoCivil', f.estadoCivil || '']]));
  if (f.noCorreos === true || d.noCorreos != null) datos.noCorreos = f.noCorreos === true;
  if (f.consentimiento && !d.consentimiento) Object.assign(datos, { consentimiento: true, fechaConsentimiento: hoy, medioConsentimiento: 'En la app, por la persona' });
  const cambios = Object.keys(datos).filter((k) => (k === 'noCorreos' ? datos[k] !== (d[k] === true) : (datos[k] ?? '') !== (d[k] ?? '')));
  return { datos, cambios };
}

/** Guarda mis datos y deja constancia de qué cambié (sin los valores). `quien` = { churchId, uid, nombre }. */
export async function guardarMisDatos({ churchId, uid, nombre }, anterior, datos, cambios) {
  if (!cambios.length) return;
  await setDoc(doc(db, 'churches', churchId, 'fichas', uid), {
    ...datos, actualizadoEn: Date.now(), actualizadoPor: uid,
    cambios: [...(anterior.cambios || []), { at: Date.now(), by: uid, campos: cambios }].slice(-50),
  }, { merge: true });
  // El aniversario se avisa a los hermanos solo con día y mes.
  if (cambios.includes('aniversario')) {
    const md = /^\d{4}-\d{2}-\d{2}$/.test(datos.aniversario) ? datos.aniversario.slice(5) : null;
    await updateDoc(doc(db, 'churches', churchId, 'people', uid), { aniversarioMD: md }).catch(() => {});
  }
  registrar(churchId, uid, nombre, 'Actualizó sus datos', nombre, cambios.join(', '));
}
