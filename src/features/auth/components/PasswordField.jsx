import { useField } from 'formik';
import clsx from 'clsx';
import FormPasswordInput from '@/components/form/FormPasswordInput';
import { getPasswordStrength } from '@/validations/commonValidation';
import styles from './Auth.module.css';

/** Password input with an optional live strength meter (signup / reset / change password). */
const PasswordField = ({ name, showStrength = false, ...rest }) => {
  const [{ value }] = useField(name);
  const strength = getPasswordStrength(value ?? '');

  return (
    <div className={styles.passwordField}>
      <FormPasswordInput name={name} {...rest} />
      {showStrength && value && (
        <div className={styles.strength} aria-live="polite">
          <div className={styles.strengthBars} aria-hidden="true">
            {[1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={clsx(
                  styles.strengthBar,
                  level <= strength.score && styles[`strength${strength.score}`],
                )}
              />
            ))}
          </div>
          <span className={styles.strengthLabel}>Password strength: {strength.label}</span>
        </div>
      )}
    </div>
  );
};

export default PasswordField;
