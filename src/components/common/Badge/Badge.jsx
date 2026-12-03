import clsx from 'clsx';
import { STATUS_META } from '@/constants/status';
import { humanize } from '@/utils/helpers';
import styles from './Badge.module.css';

/**
 * @param {{ variant?: 'primary'|'success'|'warning'|'danger'|'info'|'neutral'|'purple', dot?: boolean, size?: 'sm'|'md' }} props
 */
const Badge = ({ variant = 'neutral', dot = false, size = 'md', className, children }) => (
  <span className={clsx(styles.badge, styles[variant], styles[size], className)}>
    {dot && <span className={styles.dot} aria-hidden="true" />}
    {children}
  </span>
);

/** Maps any domain status (see constants/status.js) to a consistently coloured badge. */
export const StatusBadge = ({ status, dot = true, size }) => {
  if (!status) return null;
  const meta = STATUS_META[status] ?? { label: humanize(status), variant: 'neutral' };
  return (
    <Badge variant={meta.variant} dot={dot} size={size}>
      {meta.label}
    </Badge>
  );
};

export default Badge;
