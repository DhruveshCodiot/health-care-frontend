import clsx from 'clsx';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import styles from './Form.module.css';

/**
 * Form-level message (API error, info or success). Place above the submit button.
 * Typically fed from Formik `status.error` set by `applyApiErrorsToForm`.
 */
const FormAlert = ({ type = 'error', children }) => {
  if (!children) return null;
  const Icon = type === 'error' ? AlertCircle : type === 'info' ? Info : CheckCircle2;
  return (
    <div className={clsx(styles.alert, styles[type])} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
};

export default FormAlert;
