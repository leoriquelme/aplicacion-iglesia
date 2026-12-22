// Primeros pasos de una iglesia nueva: qué hacer, en orden, y cuáles ya están hechos (se detectan solos).

/** church, people, songs, equipo (Map del equipo de asistencia), hayAsistencia y myUid → lista de pasos. */
export function pasosDe({ church, people = [], songs = [], equipo = new Map(), hayAsistencia = false, myUid }) {
  const reales = people.filter((p) => !p.ejemplo);
  const otros = reales.filter((p) => p.uid && p.key !== myUid);
  return [
    { id: 'logo', icono: 'image', titulo: 'Pon el logo de tu iglesia', texto: 'Toca la cámara sobre el logo. Se ve en todas las pantallas y en los afiches.', to: '/iglesia/accesos', hecho: Boolean(church?.logo) },
    { id: 'servicio', icono: 'calendar', titulo: 'Elige el día y la hora del servicio', texto: 'Abre Opciones de la iglesia → Día del servicio. La app crea sola el de cada semana.', to: '/iglesia', hecho: Boolean(church?.servicio?.elegido) },
    { id: 'personas', icono: 'users', titulo: 'Trae a tu gente', texto: 'Sube tu lista desde Excel, o agrega a las personas una por una en Mi iglesia → Personas.', to: '/congrega/personas/importar', hecho: reales.some((p) => !p.uid) },
    { id: 'invitar', icono: 'phone', titulo: 'Invita a los hermanos', texto: 'En la iglesia, abre Opciones de la iglesia → Invitar hermanos: manda el link por WhatsApp o imprime el afiche con QR.', to: '/iglesia', hecho: otros.length > 0 },
    { id: 'roles', icono: 'key', titulo: 'Reparte las tareas', texto: 'Dale su rol al pastor, al director musical y a quienes toman la asistencia. Primero tienen que haber entrado con su cuenta.', to: '/iglesia/accesos', hecho: otros.some((p) => p.role === 'admin' || p.role === 'director') || [...equipo.values()].some((e) => e.estado === 'aceptado') },
    { id: 'canciones', icono: 'music', titulo: 'Agrega tus primeras canciones', texto: 'Escríbelas, pégalas o cópialas de la biblioteca compartida en Adora.', to: '/canciones', hecho: songs.some((s) => !s.ejemplo) },
    { id: 'asistencia', icono: 'hand', titulo: 'Toma la primera asistencia', texto: 'El día del servicio, abre Asistencia y toca a cada persona que llegó.', to: '/asistencia', hecho: hayAsistencia },
  ];
}

const DIAS_NUEVA = 45;
/** Una iglesia es nueva sus primeros 45 días: solo entonces los pasos se muestran solos en el lobby. */
export const esNueva = (church, ahora = Date.now()) => Boolean(church?.createdAt) && ahora - church.createdAt < DIAS_NUEVA * 864e5;
