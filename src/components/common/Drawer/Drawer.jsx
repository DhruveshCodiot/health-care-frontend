import { useId } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { useDialog } from '../Modal';
import styles from './Drawer.module.css';

/**
 * Slide-over panel for details/quick-edit views.
 * @param {{ open: boolean, onClose: () => void, title?: string, subtitle?: string, side?: 'right'|'left', size?: 'sm'|'md'|'lg', footer?: import('react').ReactNode, children?: import('react').ReactNode }} props
 */
const Drawer = ({
  open,
  onClose,
  title,
  subtitle,
  side = 'right',
  size = 'md',
  footer,
  children,
}) => {
  const titleId = useId();
  const containerRef = useDialog({ open, onClose });

  if (!open) return null;

  return createPortal(
    <div className={styles.overlay}>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <aside
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={clsx(styles.drawer, styles[side], styles[size])}
      >
        <header className={styles.header}>
          <div>
            {title && (
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
            )}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close panel">
            <X size={18} />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
};

export default Drawer;
