import { useId } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X } from 'lucide-react';
import GlowFrame from '@/components/effects/GlowFrame';
import { DESIGNS } from '@/config/theme.config';
import { useDesign } from '@/hooks/useDesign';
import { useDialog } from './useDialog';
import styles from './Modal.module.css';

/**
 * Accessible modal dialog rendered in a portal. In the Studio and Glass designs it sits in a
 * GlowFrame (React Bits BorderGlow): the edge glows near the pointer and sweeps once on open.
 *
 * @param {{
 *   open: boolean, onClose: () => void, title?: string, description?: string,
 *   size?: 'sm'|'md'|'lg'|'xl', footer?: import('react').ReactNode,
 *   closeOnOverlayClick?: boolean, children?: import('react').ReactNode,
 *   role?: 'dialog'|'alertdialog'
 * }} props
 */
const Modal = ({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  closeOnOverlayClick = true,
  role = 'dialog',
  ariaLabel,
  className,
  children,
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const containerRef = useDialog({ open, onClose });
  const framed = useDesign() !== DESIGNS.CLASSIC;

  if (!open) return null;

  const dialog = (
    <div
      ref={containerRef}
      role={role}
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      tabIndex={-1}
      className={clsx(styles.modal, framed ? styles.framed : styles[size], className)}
    >
      {(title || onClose) && (
        <header className={styles.header}>
          <div>
            {title && (
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              className={styles.close}
              onClick={onClose}
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          )}
        </header>
      )}
      {children && <div className={styles.body}>{children}</div>}
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </div>
  );

  return createPortal(
    <div className={styles.overlay}>
      <div
        className={styles.backdrop}
        onClick={closeOnOverlayClick ? onClose : undefined}
        aria-hidden="true"
      />
      {framed ? (
        <GlowFrame className={clsx(styles.frame, styles[size])} animated>
          {dialog}
        </GlowFrame>
      ) : (
        dialog
      )}
    </div>,
    document.body,
  );
};

export default Modal;
