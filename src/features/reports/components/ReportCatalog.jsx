import clsx from 'clsx';
import { REPORT_CATALOG } from '../reportConstants';
import styles from './Reports.module.css';

/** Report picker. Each card is a toggle button; the active report is `aria-pressed`. */
const ReportCatalog = ({ activeType, onSelect }) => (
  <nav aria-label="Report catalog">
    <ul className={styles.catalog}>
      {REPORT_CATALOG.map(({ type, title, description, icon: Icon, tone }) => {
        const active = type === activeType;
        return (
          <li key={type}>
            <button
              type="button"
              className={clsx(styles.catalogCard, active && styles.catalogCardActive)}
              aria-pressed={active}
              onClick={() => onSelect(type)}
            >
              <span className={clsx(styles.catalogIcon, styles[tone])} aria-hidden="true">
                <Icon size={20} />
              </span>
              <span className={styles.catalogText}>
                <span className={styles.catalogTitle}>{title}</span>
                <span className={styles.catalogDescription}>{description}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  </nav>
);

export default ReportCatalog;
