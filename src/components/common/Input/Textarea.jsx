import { forwardRef, useId } from 'react';
import clsx from 'clsx';
import Field from './Field';
import { describedBy } from './describedBy';
import styles from './Input.module.css';

const Textarea = forwardRef(
  (
    { id: providedId, label, required, error, helperText, disabled, rows = 4, className, ...rest },
    ref,
  ) => {
    const generatedId = useId();
    const id = providedId ?? generatedId;
    return (
      <Field id={id} label={label} required={required} error={error} helperText={helperText}>
        <div
          className={clsx(
            styles.control,
            styles.textareaControl,
            error && styles.invalid,
            disabled && styles.disabled,
          )}
        >
          <textarea
            ref={ref}
            id={id}
            rows={rows}
            className={clsx(styles.input, styles.textarea, className)}
            disabled={disabled}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy(id, error, helperText)}
            {...rest}
          />
        </div>
      </Field>
    );
  },
);

Textarea.displayName = 'Textarea';

export default Textarea;
