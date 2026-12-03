import clsx from 'clsx';
import { getEsiMeta } from '../../utils/emergency';
import styles from './Emergency.module.css';

/** Emergency Severity Index badge: level text is always visible, acuity name for screen readers. */
const EsiBadge = ({ level, showName = false }) => {
  const meta = getEsiMeta(level);
  return (
    <span className={clsx(styles.esi, styles[meta.tone])} title={meta.name}>
      {meta.label}
      {showName ? <span>· {meta.name}</span> : <span className="sr-only"> - {meta.name}</span>}
    </span>
  );
};

export default EsiBadge;
