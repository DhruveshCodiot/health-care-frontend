import clsx from 'clsx';
import { Inbox } from 'lucide-react';
import styles from './EmptyState.module.css';

/**
 * @example
 * <EmptyState
 *   title="No patients found"
 *   description="Try adjusting your search or filters."
 *   action={<Button icon={Plus} to={ROUTES.PATIENT_NEW}>Add Patient</Button>}
 * />
 */
const EmptyState = ({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description,
  action,
  compact = false,
}) => (
  <div className={clsx(styles.empty, compact && styles.compact)}>
    <span className={styles.icon} aria-hidden="true">
      <Icon size={compact ? 20 : 26} />
    </span>
    <h3 className={styles.title}>{title}</h3>
    {description && <p className={styles.description}>{description}</p>}
    {action && <div className={styles.action}>{action}</div>}
  </div>
);

export default EmptyState;
