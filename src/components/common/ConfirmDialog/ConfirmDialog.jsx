import { AlertTriangle, HelpCircle } from 'lucide-react';
import clsx from 'clsx';
import Modal from '../Modal';
import Button from '../Button';
import { MESSAGES } from '@/constants/messages';
import styles from './ConfirmDialog.module.css';

/**
 * Confirmation step before destructive or irreversible actions.
 *
 * @example
 * <ConfirmDialog
 *   open={deleteModal.isOpen}
 *   title="Delete Patient?"
 *   confirmLabel="Delete"
 *   loading={mutating}
 *   onConfirm={handleDelete}
 *   onCancel={deleteModal.close}
 * />
 */
const ConfirmDialog = ({
  open,
  title = 'Are you sure?',
  message = MESSAGES.CONFIRM_DELETE_MESSAGE,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const Icon = variant === 'danger' ? AlertTriangle : HelpCircle;

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onCancel}
      size="sm"
      role="alertdialog"
      ariaLabel={title}
    >
      <div className={styles.content}>
        <span className={clsx(styles.icon, styles[variant])} aria-hidden="true">
          <Icon size={22} />
        </span>
        <h2 className={styles.title}>{title}</h2>
        {message && <p className={styles.message}>{message}</p>}
      </div>
      <div className={styles.actions}>
        <Button variant="outline" onClick={onCancel} disabled={loading} data-autofocus>
          {cancelLabel}
        </Button>
        <Button
          variant={variant === 'danger' ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
};

export default ConfirmDialog;
