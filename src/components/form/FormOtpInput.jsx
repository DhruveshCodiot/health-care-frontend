import { useId, useRef } from 'react';
import clsx from 'clsx';
import { useFormField } from './useFormField';
import inputStyles from '@/components/common/Input/Input.module.css';
import styles from './Form.module.css';

/**
 * One-time-code input rendered as separate digit boxes, bound to a Formik string field.
 * Supports typing, backspace navigation, arrow keys, pasting the whole code and the
 * browser/OS one-time-code autofill. Calls `onComplete(code)` once every box is filled.
 *
 * @param {{ name: string, label: string, length?: number, autoFocus?: boolean, disabled?: boolean,
 *   onComplete?: (code: string) => void, helperText?: string }} props
 */
const FormOtpInput = ({
  name,
  label,
  length = 6,
  autoFocus = false,
  disabled,
  onComplete,
  helperText,
}) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  const inputsRef = useRef([]);
  const groupId = useId();
  const value = String(field.value ?? '');
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');
  const isDisabled = disabled || isSubmitting;
  const describedBy = error ? `${groupId}-error` : helperText ? `${groupId}-helper` : undefined;

  const focusBox = (index) => inputsRef.current[Math.max(0, Math.min(length - 1, index))]?.focus();

  const commit = (nextDigits) => {
    const next = nextDigits.join('').slice(0, length);
    helpers.setValue(next, false);
    if (next.length === length && /^\d+$/.test(next)) onComplete?.(next);
  };

  const fillFrom = (index, text) => {
    const incoming = text.replace(/\D/g, '').split('');
    if (incoming.length === 0) return;
    const next = [...digits];
    incoming.slice(0, length - index).forEach((digit, offset) => {
      next[index + offset] = digit;
    });
    commit(next);
    focusBox(index + incoming.length);
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
      } else if (index > 0) {
        next[index - 1] = '';
        focusBox(index - 1);
      }
      commit(next);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  return (
    <fieldset className={clsx(inputStyles.field, styles.otpField)} aria-describedby={describedBy}>
      <legend className={inputStyles.label}>{label}</legend>
      <div className={styles.otpBoxes}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => {
              inputsRef.current[index] = node;
            }}
            className={clsx(styles.otpBox, error && styles.otpBoxInvalid)}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={index === 0 ? length : 1}
            value={digit}
            disabled={isDisabled}
            autoFocus={autoFocus && index === 0}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={Boolean(error)}
            onFocus={(event) => event.target.select()}
            onBlur={() => helpers.setTouched(true, false)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => {
              event.preventDefault();
              fillFrom(index, event.clipboardData.getData('text'));
            }}
            onChange={(event) => {
              // Autofill drops the whole code into the first box; typing adds one digit.
              const raw = event.target.value;
              fillFrom(index, raw.length > 2 ? raw : raw.slice(-1));
            }}
          />
        ))}
      </div>
      {error ? (
        <p id={`${groupId}-error`} className={inputStyles.error} role="alert">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={`${groupId}-helper`} className={inputStyles.helper}>
            {helperText}
          </p>
        )
      )}
    </fieldset>
  );
};

export default FormOtpInput;
