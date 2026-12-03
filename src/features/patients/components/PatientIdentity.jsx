import clsx from 'clsx';
import { Avatar } from '@/components/common';
import styles from './PatientIdentity.module.css';

/** Avatar + name + secondary line, used in tables, drawers and pickers. */
const PatientIdentity = ({ name, secondary, size = 'sm', className }) => (
  <span className={clsx(styles.identity, className)}>
    <Avatar name={name} size={size} />
    <span className={styles.text}>
      <span className={styles.name}>{name || '—'}</span>
      {secondary && <span className={styles.secondary}>{secondary}</span>}
    </span>
  </span>
);

export default PatientIdentity;
