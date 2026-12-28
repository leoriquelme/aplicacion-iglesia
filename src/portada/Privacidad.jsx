// Privacidad: qué datos guarda la app, quién los ve y cómo pedir que se corrijan o borren. Se abre sin cuenta (#/privacidad).
// Si cambia qué se guarda o quién lo ve (firestore.rules), hay que actualizar esta página.
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { APP_NOMBRE, CONTACTO } from '../lib/marca.js';
import './portada.css';

export default function Privacidad() {
  const navigate = useNavigate();
  const { key } = useLocation();
  // Con un link directo no hay página anterior: se va al inicio.
  const volver = () => (key === 'default' ? navigate('/') : navigate(-1));
  useEffect(() => { document.title = `Privacidad · ${APP_NOMBRE}`; window.scrollTo(0, 0); }, []);
  return (
    <div className="portada">
      <header className="portada-barra"><button type="button" className="btn ghost" onClick={volver}>← Volver</button></header>
      <main className="portada-privacidad">
        <h1>Tus datos en {APP_NOMBRE}</h1>
        <p>Qué guardamos, quién lo ve y cómo pedir que lo borremos.</p>

        <h2>Qué guardamos</h2>
        <ul>
          <li><strong>Tu cuenta:</strong> nombre, correo y, si los agregas, tu foto y fecha de nacimiento.</li>
          <li><strong>Tu ficha en la iglesia:</strong> lo que tú o tu iglesia anoten, como celular, dirección, familia y estado civil.</li>
          <li><strong>Tu participación:</strong> a qué servicios asististe, en qué equipos sirves y los motivos de oración que compartas.</li>
          <li><strong>Notas pastorales y de salud:</strong> solo si los pastores de tu iglesia las escriben.</li>
        </ul>

        <h2>Quién lo ve</h2>
        <ul>
          <li><strong>Los hermanos de tu iglesia</strong> ven tu nombre, foto, familia, equipos, grupo de edad y el día de tu cumpleaños y aniversario. Tu celular y tu correo, solo si decides aparecer en el directorio.</li>
          <li><strong>El Administrador y los Pastores</strong> ven tu ficha completa y tu asistencia.</li>
          <li><strong>El Dueño de la iglesia en la app y los Pastores</strong> son los únicos que ven las notas pastorales y de salud.</li>
          <li><strong>El equipo de asistencia</strong> ve quién vino a cada servicio.</li>
          <li>Las otras iglesias no ven tus datos.</li>
          <li><strong>Las canciones compartidas con la comunidad</strong> (título, autor, acordes y letra) las ve cualquiera con cuenta en la app, aunque no sea de una iglesia, junto con el nombre de tu iglesia y el de quien la agregó. De cada letra compartida guardamos un registro con el nombre y correo de quien la agregó o la cambió, la fecha y lo que aceptó; solo lo ven esa persona y quien administra la app.</li>
        </ul>

        <h2>Dónde queda</h2>
        <p>En los servidores de Google (Firebase), que pueden estar fuera de Chile. Una copia queda en tu celular para que la app abra sin internet. Quien administra la app puede acceder a la base de datos para mantenerla.</p>
        <p>No vendemos datos ni mostramos publicidad. Si tocas un video de YouTube o una canción de Spotify, esos servicios aplican sus propias reglas.</p>

        <h2>Niños</h2>
        <p>Cada iglesia es responsable de tener el permiso del papá, la mamá o quien los cuide antes de anotar a un niño.</p>

        <h2>Qué puedes pedir</h2>
        <p>Tus datos los corriges en Mi perfil. Para pedir una copia o que los borremos, escribe a <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a> o habla con el Administrador de tu iglesia. Si dejas la iglesia, tu contacto sale del Directorio al instante, y el Administrador puede borrar tu ficha desde Personas y accesos.</p>
        <p className="muted small">Actualizado el 24 de diciembre de 2026.</p>
      </main>
    </div>
  );
}
