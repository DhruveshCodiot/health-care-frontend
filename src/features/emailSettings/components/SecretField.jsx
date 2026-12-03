import { useFormikContext } from 'formik';
import { Lock, RotateCcw } from 'lucide-react';
import { FormPasswordInput } from '@/components/form';
import { SECRET_ACTIONS } from '../emailSettingsConstants';
import styles from './EmailSettings.module.css';

/**
 * A write-only secret (SMTP password, SES secret key). A stored one shows masked with its
 * last 4 characters and Replace / Remove; typing a new one replaces it on save. Removing only
 * marks it: nothing changes until the form is saved.
 *
 * @param {{ name: string, actionName: string, label: string, stored?: boolean, hint?: string|null,
 *   helperText?: string, placeholder?: string, disabled?: boolean }} props
 */
const SecretField = ({
  name,
  actionName,
  label,
  stored = false,
  hint,
  helperText,
  placeholder,
  disabled = false,
}) => {
  const { getFieldProps, getFieldMeta, setFieldValue, submitCount } = useFormikContext();
  const action = getFieldProps(actionName).value;
  const meta = getFieldMeta(name);
  const error = (meta.touched || submitCount > 0) && meta.error;
  const id = name.replace(/\./g, '-');

  const setAction = (next) => {
    setFieldValue(actionName, next);
    if (next !== SECRET_ACTIONS.REPLACE) setFieldValue(name, '');
  };

  if (stored && action !== SECRET_ACTIONS.REPLACE) {
    const removing = action === SECRET_ACTIONS.REMOVE;
    return (
      <div className={styles.secret}>
        <span className={styles.secretLabel} id={`${id}-label`}>
          {label}
        </span>
        <div
          className={styles.secretBox}
          role="group"
          aria-labelledby={`${id}-label`}
          data-removing={removing || undefined}
        >
          <Lock size={16} aria-hidden="true" />
          {removing ? (
            <span className={styles.secretRemoving}>Removed when you save</span>
          ) : (
            <span className={`${styles.secretValue} mono`} aria-label={`Stored, ending ${hint}`}>
              ••••{hint}
            </span>
          )}
          {!disabled && (
            <span className={styles.secretActions}>
              {removing ? (
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => setAction(SECRET_ACTIONS.KEEP)}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Undo
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.linkButton}
                    onClick={() => setAction(SECRET_ACTIONS.REPLACE)}
                    aria-label={`Replace ${label.toLowerCase()}`}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    className={`${styles.linkButton} ${styles.linkDanger}`}
                    onClick={() => setAction(SECRET_ACTIONS.REMOVE)}
                    aria-label={`Remove ${label.toLowerCase()}`}
                  >
                    Remove
                  </button>
                </>
              )}
            </span>
          )}
        </div>
        {error ? (
          <p className={styles.secretError} role="alert">
            {error}
          </p>
        ) : (
          <p className={styles.secretHelp}>Stored encrypted — never shown again</p>
        )}
      </div>
    );
  }

  return (
    <div className={styles.secret}>
      <FormPasswordInput
        name={name}
        id={id}
        label={label}
        autoComplete="new-password"
        placeholder={placeholder}
        helperText={helperText}
        disabled={disabled}
        // focus the new input after "Replace"
        autoFocus={stored}
      />
      {stored && !disabled && (
        <button
          type="button"
          className={`${styles.linkButton} ${styles.keepCurrent}`}
          onClick={() => setAction(SECRET_ACTIONS.KEEP)}
        >
          Keep the current one (••••{hint})
        </button>
      )}
    </div>
  );
};

export default SecretField;
