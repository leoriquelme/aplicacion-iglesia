// Hermanos: todos los de la iglesia con su nombre y foto (como People de Planning Center).
// El celular y el correo solo de quienes aceptaron aparecer en el directorio (en Mi perfil). Es voluntario.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar } from '../components/Avatares.jsx';
import Icon from '../components/Icon.jsx';
import { useDirectorio } from '../lib/directorio.jsx';
import { linkWhatsApp, numeroWhatsApp } from '../lib/saludos.js';
import { activo, nombreDe, norm, useCongrega } from './datos.jsx';

export default function Directorio() {
  const { churchId, people, familias, myUid, verPrivado } = useCongrega();
  const dir = useDirectorio(churchId);
  const [params] = useSearchParams(); // ?q= al llegar desde el buscador de toda la app
  const [q, setQ] = useState(params.get('q') || '');
  // El hermano no ve quién está inactivo o falleció (es dato privado): por eso le mostramos a quienes usan la app
  // y a quienes compartieron su contacto. El Pastor y el Administrador ven a todos los activos.
  const visible = (p) => (verPrivado ? activo(p) && p.tipo !== 'Visita' : Boolean(p.uid) || dir.has(p.key));
  const lista = people.filter((p) => visible(p) && !p.ejemplo && norm(nombreDe(p)).includes(norm(q.trim())))
    .sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), 'es'));
  return (
    <div className="cg-stack">
      <div className="page-head"><div><h1>Hermanos</h1><p className="muted">{q.trim() ? `${lista.length} con ese nombre` : `${lista.length} ${lista.length === 1 ? 'hermano' : 'hermanos'}${verPrivado ? '' : lista.length === 1 ? ' usa la app' : ' usan la app'}`}. El celular aparece solo si la persona decidió compartirlo.</p></div></div>
      {!dir.has(myUid) && <div className="card small">¿Quieres que los hermanos vean tu celular? Actívalo en <Link to="/congrega/perfil">Mi perfil</Link>. Es voluntario.</div>}
      {(people.length > 6 || q) && <input type="search" placeholder="Buscar por nombre" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en el directorio" />}
      {!lista.length && <div className="card muted">{q ? 'Nadie con ese nombre.' : 'Todavía no hay hermanos.'}</div>}
      {lista.map((p) => {
        const c = dir.get(p.key) || {};
        const fam = p.familiaId && familias.get(p.familiaId);
        return (
          <article key={p.key} className="card cg-item directorio-item">
            <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
            <span className="cg-quien"><span className="cg-nombre">{nombreDe(p)}{p.key === myUid ? ' (tú)' : ''}</span><span className="cg-meta">{[fam && `Familia ${fam.name}`, c.telefono].filter(Boolean).join(' · ')}</span></span>
            <span className="cg-row directorio-acciones">
              {c.telefono && <a className="btn small" href={`tel:${c.telefono.replace(/[^\d+]/g, '')}`} aria-label={`Llamar a ${nombreDe(p)}`}><Icon name="phone" /></a>}
              {numeroWhatsApp(c.telefono) && <a className="btn small" href={linkWhatsApp(c.telefono, '')} target="_blank" rel="noreferrer">WhatsApp</a>}
              {c.email && <a className="btn small ghost" href={`mailto:${c.email}`}>Correo</a>}
            </span>
          </article>
        );
      })}
    </div>
  );
}
