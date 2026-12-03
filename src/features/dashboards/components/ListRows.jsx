import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import Avatar from '@/components/common/Avatar';
import EmptyState from '@/components/common/EmptyState';
import styles from './Dashboards.module.css';

/**
 * Compact list used by many dashboard widgets (rounds, queues, alerts, tasks…).
 *
 * @param {{
 *   items: Array<{
 *     id: string, title: import('react').ReactNode, subtitle?: import('react').ReactNode,
 *     meta?: import('react').ReactNode, trailing?: import('react').ReactNode,
 *     avatarName?: string, icon?: import('react').ComponentType<{ size?: number }>,
 *     tone?: 'primary'|'success'|'warning'|'danger'|'info'|'neutral'|'purple', to?: string,
 *   }>,
 *   empty?: { title: string, description?: string, icon?: any }, label?: string,
 * }} props
 */
const ListRows = ({ items, empty = { title: 'Nothing to show' }, label }) => {
  if (!items?.length) return <EmptyState compact {...empty} />;

  return (
    <ul className={styles.rows} aria-label={label}>
      {items.map((item) => {
        const content = (
          <>
            {item.avatarName ? (
              <Avatar name={item.avatarName} size="sm" />
            ) : (
              item.icon && (
                <span
                  className={clsx(styles.rowIcon, styles[`tone-${item.tone ?? 'neutral'}`])}
                  aria-hidden="true"
                >
                  <item.icon size={16} />
                </span>
              )
            )}
            <span className={styles.rowBody}>
              <span className={styles.rowTitle}>{item.title}</span>
              {item.subtitle && <span className={styles.rowSubtitle}>{item.subtitle}</span>}
            </span>
            {item.meta && <span className={styles.rowMeta}>{item.meta}</span>}
            {item.trailing}
          </>
        );
        return (
          <li key={item.id}>
            {item.to ? (
              <Link to={item.to} className={clsx(styles.row, styles.rowLink)}>
                {content}
              </Link>
            ) : (
              <div className={styles.row}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default ListRows;
