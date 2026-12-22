import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { estadoPlan } from '../lib/planes.js';
import Icon from './Icon.jsx';

/** Barra arriba cuando el plan venció (la ven todos) o está por vencer (solo el Dueño). */
export default function AvisoPlan() {
  const { plan, esDuenoReal } = useStore();
  const e = estadoPlan(plan);
  if (!e.vencido && !(e.porVencer && esDuenoReal)) return null;
  return (
    <div className="en-vivo-barra" role="status">
      <Icon name="tag" />
      <span className="grow">
        {e.vencido
          ? <><strong>El plan de la iglesia venció.</strong> Pueden ver y descargar todo, pero no guardar cambios.</>
          : <>{plan.plan === 'prueba' ? 'La prueba gratis' : 'El plan'} termina en <strong>{e.dias} {e.dias === 1 ? 'día' : 'días'}</strong>.</>}
      </span>
      {esDuenoReal && <Link className="btn small primary" to="/iglesia/plan">Ver plan</Link>}
    </div>
  );
}
