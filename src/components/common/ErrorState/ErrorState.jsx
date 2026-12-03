import clsx from 'clsx';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from '../Button';
import { MESSAGES } from '@/constants/messages';
import styles from './ErrorState.module.css';

/**
 * Friendly error panel. Pass the normalised AppError's `message` - never raw server output.
 */
const ErrorState = ({
  title = 'Something went wrong',
  message = MESSAGES.GENERIC_ERROR,
  onRetry,
  retryLabel = 'Try again',
  compact = false,
  action,
}) => (
  <div className={clsx(styles.error, compact && styles.compact)} role="alert">
    <span className={styles.icon} aria-hidden="true">
      <AlertCircle size={compact ? 20 : 26} />
    </span>
    <h3 className={styles.title}>{title}</h3>
    <p className={styles.message}>{message}</p>
    {(onRetry || action) && (
      <div className={styles.actions}>
        {onRetry && (
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
        {action}
      </div>
    )}
  </div>
);

export default ErrorState;
