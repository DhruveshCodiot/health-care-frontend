import { forwardRef, useId } from 'react';
import clsx from 'clsx';
import styles from './Input.module.css';

/** Checkbox with inline label. `label` may be a node (e.g. text containing a link). */
const Checkbox = forwardRef(
  ({ id: providedId, label, error, helperText, className, indeterminate, ...rest }, ref) => {
    const generatedId = useId();
    const id = providedId ?? generatedId;

    const setRef = (node) => {
      if (node) node.indeterminate = Boolean(indeterminate);
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    };

    return (
      <div className={clsx(styles.checkboxField, className)}>
        <label htmlFor={id} className={styles.checkboxLabel}>
          <input
            ref={setRef}
            id={id}
            type="checkbox"
            className={styles.checkbox}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            {...rest}
          />
          {label && <span>{label}</span>}
        </label>
        {error ? (
          <p id={`${id}-error`} className={styles.error} role="alert">
            {error}
          </p>
        ) : (
          helperText && <p className={styles.helper}>{helperText}</p>
        )}
      </div>
    );
  },
);

Checkbox.displayName = 'Checkbox';

export default Checkbox;
