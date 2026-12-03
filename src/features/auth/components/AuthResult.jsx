import clsx from 'clsx';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import styles from './Auth.module.css';

/** Success / failure panel shown after signup, reset requests and similar flows. */
const AuthResult = ({ variant = 'success', title, message, children }) => {
  const Icon = variant === 'success' ? CheckCircle2 : AlertTriangle;
  return (
    <div className={styles.result} role={variant === 'success' ? 'status' : 'alert'}>
      <span
        className={clsx(styles.resultIcon, variant !== 'success' && styles.resultIconDanger)}
        aria-hidden="true"
      >
        <Icon size={30} />
      </span>
      <h1 className={styles.title}>{title}</h1>
      {message && <p className={styles.resultMessage}>{message}</p>}
      {children}
    </div>
  );
};

export default AuthResult;
