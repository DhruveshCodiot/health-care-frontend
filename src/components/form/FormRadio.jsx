import { useId } from 'react';
import { useFormField } from './useFormField';
import styles from '@/components/common/Input/Input.module.css';

/** Formik-bound radio group. `options: [{ value, label }]`. */
const FormRadio = ({ name, label, options = [], required, helperText, disabled }) => {
  const { field, error, isSubmitting } = useFormField(name);
  const groupId = useId();

  return (
    <fieldset className={styles.field} aria-describedby={error ? `${groupId}-error` : undefined}>
      {label && (
        <legend className={styles.label}>
          {label}
          {required && (
            <span className={styles.required} aria-hidden="true">
              *
            </span>
          )}
        </legend>
      )}
      <div className={styles.radioGroup} role="radiogroup" aria-invalid={Boolean(error)}>
        {options.map((option) => (
          <label key={option.value} className={styles.checkboxLabel}>
            <input
              type="radio"
              className={styles.checkbox}
              name={field.name}
              value={option.value}
              checked={field.value === option.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              disabled={disabled || isSubmitting}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${groupId}-error`} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        helperText && <p className={styles.helper}>{helperText}</p>
      )}
    </fieldset>
  );
};

export default FormRadio;
