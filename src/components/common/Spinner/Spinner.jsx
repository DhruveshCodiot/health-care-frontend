import clsx from 'clsx';
import styles from './Spinner.module.css';

/**
 * @param {{ size?: 'sm'|'md'|'lg', label?: string, className?: string }} props
 */
const Spinner = ({ size = 'md', label = 'Loading', className }) => (
  <span className={clsx(styles.spinner, styles[size], className)} role="status" aria-live="polite">
    <span className="sr-only">{label}</span>
  </span>
);

/** Full-area loader used for route-level Suspense and session bootstrap. */
export const PageLoader = ({ label = 'Loading…', fullScreen = false }) => (
  <div className={clsx(styles.pageLoader, fullScreen && styles.fullScreen)}>
    <Spinner size="lg" label={label} />
    <span className={styles.pageLoaderText}>{label}</span>
  </div>
);

export default Spinner;
