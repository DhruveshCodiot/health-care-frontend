import { forwardRef, useId } from 'react';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { Field, describedBy } from '../Input';
import inputStyles from '../Input/Input.module.css';

/**
 * Native select (best accessibility + mobile UX).
 * @param {{ options: Array<{ value: string|number, label: string, disabled?: boolean }>, placeholder?: string } & object} props
 */
const Select = forwardRef(
  (
    {
      id: providedId,
      label,
      required,
      error,
      helperText,
      options = [],
      placeholder,
      disabled,
      loading,
      hideLabel,
      containerClassName,
      className,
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
        <div
          className={clsx(
            inputStyles.control,
            error && inputStyles.invalid,
            (disabled || loading) && inputStyles.disabled,
          )}
        >
          <select
            ref={ref}
            id={id}
            className={clsx(inputStyles.input, inputStyles.select, className)}
            disabled={disabled || loading}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy(id, error, helperText)}
            {...rest}
          >
            {placeholder !== undefined && (
              <option value="">{loading ? 'Loading…' : placeholder}</option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className={inputStyles.selectIcon} aria-hidden="true" />
        </div>
      </Field>
    );
  },
);

Select.displayName = 'Select';

export default Select;
