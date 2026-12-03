import clsx from 'clsx';
import styles from './Input.module.css';

/**
 * Shared label / helper / error wrapper for every form control (plain and Formik-bound).
 * Generates the ids used by `aria-describedby` so inputs stay accessible.
 */
const Field = ({
  id,
  label,
  required,
  error,
  helperText,
  className,
  children,
  hideLabel = false,
}) => (
  <div className={clsx(styles.field, className)}>
    {label && (
      <label htmlFor={id} className={clsx(styles.label, hideLabel && 'sr-only')}>
        {label}
        {required && (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
    )}
    {children}
    {error ? (
      <p id={`${id}-error`} className={styles.error} role="alert">
        {error}
      </p>
    ) : (
      helperText && (
        <p id={`${id}-helper`} className={styles.helper}>
          {helperText}
        </p>
      )
    )}
  </div>
);

export default Field;
