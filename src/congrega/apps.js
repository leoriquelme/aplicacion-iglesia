// Las tres apps, en el orden en que se muestran (lobby y barra de arriba).
// iglesia: solo con una iglesia abierta. equipo: la usa el equipo de asistencia; los demás ven cómo ofrecerse.
export const APPS = [
  { id: 'adora', ruta: '/', nombre: 'Adora', icon: 'music', texto: 'Canciones, servicios, equipos y letras en vivo.' },
  { id: 'congrega', ruta: '/congrega', nombre: 'Mi iglesia', icon: 'users', texto: 'Hermanos, oración, cumpleaños y tu ficha.', iglesia: true },
  { id: 'asistencia', ruta: '/asistencia', nombre: 'Asistencia', icon: 'hand', texto: 'Toma la asistencia de los servicios de hoy.', iglesia: true, equipo: true },
];

// Qué app eligió la persona la última vez (Adora, Congrega o Asistencia), en este teléfono o computador.
const KEY = 'app-elegida';
export const appElegida = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const elegirApp = (id) => { try { localStorage.setItem(KEY, id); } catch { /* sin espacio */ } };
