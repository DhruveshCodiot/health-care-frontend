import { memo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import clsx from 'clsx';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { removeToast, selectToasts } from '@/app/slices/notificationSlice';
import { APP_CONFIG } from '@/config/app.config';
import styles from './Toast.module.css';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const Toast = memo(({ toast, onDismiss }) => {
  const { id, type, title, message, duration = APP_CONFIG.toastDurationMs } = toast;
  const Icon = ICONS[type] ?? Info;

  useEffect(() => {
    if (duration <= 0) return undefined;
    const timer = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onDismiss]);

  return (
    <div className={clsx(styles.toast, styles[type])} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={20} className={styles.icon} aria-hidden="true" />
      <div className={styles.content}>
        <p className={styles.title}>{title}</p>
        {message && <p className={styles.message}>{message}</p>}
      </div>
      <button
        type="button"
        className={styles.close}
        onClick={() => onDismiss(id)}
        aria-label="Dismiss notification"
      >
        <X size={16} />
      </button>
    </div>
  );
});

Toast.displayName = 'Toast';

/** Renders the global toast queue. Mounted once in AppProviders. */
const ToastContainer = () => {
  const toasts = useSelector(selectToasts);
  const dispatch = useDispatch();
  const handleDismiss = (id) => dispatch(removeToast(id));

  return createPortal(
    <div className={styles.container} aria-live="polite">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={handleDismiss} />
      ))}
    </div>,
    document.body,
  );
};

export default ToastContainer;
