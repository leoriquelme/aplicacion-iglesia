// Perfiles de acceso de Congrega (y su relación con Adora).
//
// Árbol de mando (aprobado por Leonardo el 2026-11-30):
//   Dueño (church.ownerUid, quien creó la iglesia) → Administrador → Pastor · Director musical · Coordinador de asistencia
//   → Equipo de asistencia → Hermano (todos).
// Cómo se guarda (los mismos datos de siempre, sin migración):
//   members.role = admin (Administrador) · director (Director musical) · colaborador o miembro (los dos son Hermano)
//   members.perfiles ⊆ [pastor, asisAdmin (Coordinador de asistencia)]
//   Equipo de asistencia = equipoEstacion/{uid} invitado y aceptado.
// Las reglas de Firebase (firestore.rules) aplican lo mismo; esto solo decide qué mostrar.

export const PERFIL_PRINCIPAL = [
  ['admin', 'Administrador'],
  ['director', 'Director musical'],
  ['colaborador', 'Hermano'],
];
export const PERFILES_EXTRA = [
  ['pastor', 'Pastor'],
  ['asisAdmin', 'Coordinador de asistencia'],
];
export const MAX_EQUIPO_ESTACION = 8;

/** Qué hace cada perfil, en palabras simples (se muestra en Ajustes). */
export const QUE_HACE = {
  dueno: 'Todo. Nombra o quita Administradores, ve las notas pastorales y de salud y el registro de cambios. Nadie le puede quitar el perfil.',
  admin: 'Todo en las 3 apps, menos nombrar Administradores y ver notas pastorales o de salud. Asigna los demás roles e invita.',
  pastor: 'Mi iglesia: ve todas las fichas con notas pastorales y de salud, corrige datos, fotos y familias, y ve e imprime los gráficos.',
  director: 'Adora: crea y edita canciones y servicios y pasa la letra en vivo. Ve a quienes participan en Adora.',
  asisAdmin: 'Asistencia: crea eventos, arma el equipo, aprueba turnos, corrige días pasados y ve los reportes.',
  asistencia: 'Equipo de asistencia (hasta 8): con turno aprobado, marca la asistencia de ese día y agrega visitas. No ve teléfonos ni direcciones.',
  colaborador: 'Todos: ve canciones y servicios, se anota para servir, pide oración y actualiza su propia ficha.',
};
QUE_HACE.miembro = QUE_HACE.colaborador;

export const nombrePerfil = (rol) => ({ ...Object.fromEntries([...PERFIL_PRINCIPAL, ...PERFILES_EXTRA]), miembro: 'Hermano', asistencia: 'Equipo de asistencia', dueno: 'Dueño' })[rol] || 'Hermano';

/** Roles de una persona para mostrarlos a los demás, el más importante primero. Hermano solo si no tiene otro. */
export function rolesVisibles({ role, perfiles = [], enEquipo = false, esDueno = false } = {}) {
  if (role === 'admin') return [esDueno ? 'dueno' : 'admin'];
  const r = [perfiles.includes('pastor') && 'pastor', role === 'director' && 'director', perfiles.includes('asisAdmin') && 'asisAdmin', enEquipo && 'asistencia'].filter(Boolean);
  return r.length ? r : ['colaborador'];
}
const ORDEN_ROLES = ['dueno', 'pastor', 'admin', 'director', 'asisAdmin', 'asistencia', 'colaborador'];
export const ordenRol = (roles) => ORDEN_ROLES.indexOf(roles[0]);

/**
 * Permisos de quien usa la app.
 * `role`: perfil principal; `perfiles`: lista de extra; `enEquipo`: aceptó estar en el equipo de estación; `esDueno`: creó la iglesia.
 */
export function permisosDe({ role = 'colaborador', perfiles = [], enEquipo = false, esDueno = false, soloLectura = false } = {}) {
  const extra = new Set(Array.isArray(perfiles) ? perfiles : []);
  const admin = role === 'admin';
  const pastor = admin || extra.has('pastor');
  const asisAdmin = admin || extra.has('asisAdmin');
  const marca = asisAdmin || enEquipo === true;
  const director = role === 'director';
  const dueno = esDueno && admin;
  return {
    dueno,
    admin,
    pastor,
    asisAdmin,
    marca,
    /** Equipo de asistencia: solo el evento del día y con turno aprobado. */
    soloHoy: marca && !asisAdmin,
    director,
    /** Ve la lista de personas de la iglesia (el Director ve a los de Adora en Adora). */
    verPersonas: pastor || asisAdmin,
    /** Corrige nombre, foto y familia de cualquiera. */
    editarPersonas: pastor && !soloLectura,
    /** Notas pastorales y de salud (Ley 21.719): solo el Dueño y los Pastores. */
    verNotas: dueno || extra.has('pastor'),
    /** Ve contacto, cumpleaños y notas de todos. */
    verPrivado: pastor,
    /** Ve la asistencia (para marcar o en reportes). */
    verAsistencia: marca || pastor,
    /** Gráficos de la iglesia (asistencia, visitas, cuidado): solo el Pastor y el Administrador. */
    verGraficos: pastor,
    /** Edita la ficha privada (contacto y notas) de cualquiera. */
    editarFicha: pastor && !soloLectura,
  };
}

/** Pestañas de Congrega según los permisos. La asistencia ahora vive en su propia app (pestanasAsistencia). */
export function pestanasCongrega(p) {
  const t = ['inicio']; // quien no ve personas tiene el Inicio del hermano
  if (p.verPersonas) t.push('personas', 'equipos', ...(p.verGraficos ? ['graficos'] : []));
  else t.push('hermanos', 'oracion', 'perfil'); // la agenda y los equipos se abren desde el Inicio
  t.push('ajustes');
  return t;
}

/**
 * Pestañas de la app Asistencia. `miEquipo`: estado en el equipo de estación ('invitado' | 'aceptado' | undefined).
 * Hoy: servicios del día para tomar asistencia. Turnos: ofrecerse o aprobar. Eventos: revisar y corregir.
 * Sin acceso (ni marca ni invitado) → lista vacía.
 */
export function pestanasAsistencia(p, miEquipo) {
  if (!p.marca && miEquipo !== 'invitado' && miEquipo !== 'aceptado') return []; // 'solicitud' aún no entra
  const t = ['hoy'];
  if (p.asisAdmin || miEquipo === 'aceptado') t.push('turnos');
  if (p.asisAdmin) t.push('eventos');
  return t;
}

/** ¿Quien cambia (`yo`) puede cambiar el perfil de `otro`? */
export function puedeCambiarPerfil(yo, otro) {
  if (!yo.admin) return false;
  if (otro.esDueno) return false;
  if (otro.role === 'admin' && !yo.dueno) return false;
  return true;
}

/**
 * "Ver la app como…": el Dueño elige un perfil para ver la app como la ven los demás.
 * Solo cambia lo que se muestra en este equipo; su cuenta real no cambia.
 */
export const VISTAS = [
  { id: 'colaborador', label: 'Hermano', role: 'colaborador', perfiles: [] },
  { id: 'encargado', label: 'Equipo de asistencia', role: 'colaborador', perfiles: [], enEquipo: true },
  { id: 'asisAdmin', label: 'Coordinador de asistencia', role: 'colaborador', perfiles: ['asisAdmin'] },
  { id: 'director', label: 'Director musical', role: 'director', perfiles: [] },
  { id: 'pastor', label: 'Pastor', role: 'colaborador', perfiles: ['pastor'] },
  { id: 'admin', label: 'Administrador (sin ser Dueño)', role: 'admin', perfiles: [] },
];
export const vistaPorId = (id) => VISTAS.find((v) => v.id === id) || null;

/** Lo que va a permisosDe() según el store, considerando "Ver como". */
export function entradaPermisos({ role, misPerfiles = [], vistaComo, church, myUid, soloLectura = false }, enEquipoReal) {
  return {
    role,
    perfiles: misPerfiles,
    enEquipo: vistaComo ? vistaComo.enEquipo === true : enEquipoReal,
    esDueno: !vistaComo && church?.ownerUid === myUid,
    soloLectura, // plan vencido: se ve, pero no se edita
  };
}
