import clsx from 'clsx';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './PageContainer.module.css';

/**
 * Standard page frame: title row (with actions) + content. Also sets `document.title`.
 *
 * @param {{ title: string, subtitle?: import('react').ReactNode, actions?: import('react').ReactNode,
 *   documentTitle?: string, children: import('react').ReactNode, className?: string }} props
 */
const PageContainer = ({ title, subtitle, actions, documentTitle, children, className }) => {
  useDocumentTitle(documentTitle ?? title);

  return (
    <div className={clsx(styles.page, className)}>
      {(title || actions) && (
        <div className={styles.header}>
          <div className={styles.heading}>
            {title && <h1 className={styles.title}>{title}</h1>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
      )}
      <div className={styles.content}>{children}</div>
    </div>
  );
};

export default PageContainer;
