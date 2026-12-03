import clsx from 'clsx';
import { clamp } from '@/utils/helpers';
import styles from './ProgressBar.module.css';

/**
 * Linear meter used for occupancy, stock levels and collection rates.
 * When `variant="auto"` the colour moves green -> amber -> red as the value rises.
 */
const ProgressBar = ({
  value = 0,
  max = 100,
  variant = 'primary',
  size = 'md',
  label,
  showValue = false,
  className,
}) => {
  const percent = max > 0 ? clamp((value / max) * 100, 0, 100) : 0;
  const resolvedVariant =
    variant === 'auto'
      ? percent >= 90
        ? 'danger'
        : percent >= 75
          ? 'warning'
          : 'success'
      : variant;

  return (
    <div className={clsx(styles.wrapper, className)}>
      {(label || showValue) && (
        <div className={styles.meta}>
          {label && <span>{label}</span>}
          {showValue && <span className={styles.value}>{Math.round(percent)}%</span>}
        </div>
      )}
      <div
        className={clsx(styles.track, styles[size])}
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
      >
        <div
          className={clsx(styles.bar, styles[resolvedVariant])}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};

export default ProgressBar;
