import { forwardRef, useId } from 'react';
import clsx from 'clsx';
import Spinner from '../Spinner';
import Field from './Field';
import { describedBy } from './describedBy';
import styles from './Input.module.css';

/**
 * Text input with label, helper text, error, leading icon and trailing slot.
 *
 * @param {{
 *   label?: string, required?: boolean, error?: string, helperText?: string,
 *   loading?: boolean, icon?: import('react').ComponentType<{ size?: number }>,
 *   trailing?: import('react').ReactNode, hideLabel?: boolean, containerClassName?: string,
 * } & import('react').InputHTMLAttributes<HTMLInputElement>} props
 */
const Input = forwardRef(
  (
    {
      id: providedId,
      label,
      required,
      error,
      helperText,
      loading = false,
      disabled,
      icon: Icon,
      trailing,
      hideLabel,
      containerClassName,
      className,
      type = 'text',
      ...rest
    },
    ref,
  ) => {
    const generatedId = useId();
    const id = providedId ?? generatedId;

    return (
      <Field
        id={id}
        label={label}
        required={required}
        error={error}
        helperText={helperText}
        hideLabel={hideLabel}
        className={containerClassName}
      >
        <div className={clsx(styles.control, error && styles.invalid, disabled && styles.disabled)}>
          {Icon && <Icon size={16} className={styles.leadingIcon} aria-hidden="true" />}
          <input
            ref={ref}
            id={id}
            type={type}
            className={clsx(styles.input, className)}
            disabled={disabled || loading}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy(id, error, helperText)}
            {...rest}
          />
          {loading && <Spinner size="sm" className={styles.trailing} />}
          {!loading && trailing && <span className={styles.trailing}>{trailing}</span>}
        </div>
      </Field>
    );
  },
);

Input.displayName = 'Input';

export default Input;
