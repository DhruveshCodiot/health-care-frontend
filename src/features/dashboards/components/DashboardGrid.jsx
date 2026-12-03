import clsx from 'clsx';
import styles from './Dashboards.module.css';

/** 12-column responsive grid for dashboard widgets. */
const DashboardGrid = ({ className, children }) => (
  <div className={clsx(styles.grid, className)}>{children}</div>
);

/**
 * @param {{ span?: number, spanTablet?: number, className?: string, children: import('react').ReactNode }} props
 *   `span` applies on desktop (>1280px); `spanTablet` (default: 12 when span > 6, else 6) up to 1280px;
 *   every item is full width below 768px.
 */
export const GridItem = ({ span = 12, spanTablet, className, children }) => (
  <div
    className={clsx(styles.item, className)}
    style={{ '--span': span, '--span-tablet': spanTablet ?? (span > 6 ? 12 : 6) }}
  >
    {children}
  </div>
);

export default DashboardGrid;
