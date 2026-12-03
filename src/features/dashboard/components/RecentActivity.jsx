import { memo } from 'react';
import clsx from 'clsx';
import {
  ArrowRightLeft,
  CalendarCheck,
  CreditCard,
  FileText,
  FlaskConical,
  LogOut,
  UserPlus,
  Activity,
} from 'lucide-react';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { formatDateTime, formatRelativeTime } from '@/utils/formatDate';
import styles from './Dashboard.module.css';

const ACTIVITY_ICONS = {
  lab_result: FlaskConical,
  admission: UserPlus,
  discharge: LogOut,
  transfer: ArrowRightLeft,
  appointment: CalendarCheck,
  invoice: FileText,
  payment: CreditCard,
};

/**
 * Reusable activity feed.
 * @param {{ items: Array<{ id: string, type: string, title: string, description?: string, timestamp: string, status?: string, icon?: any }>, title?: string }} props
 */
const RecentActivity = ({ items = [], title = 'Recent Activity' }) => (
  <Card title={title} subtitle="Latest events across the hospital">
    {items.length === 0 ? (
      <EmptyState compact icon={Activity} title="No recent activity" />
    ) : (
      <ol className={styles.activity}>
        {items.map((item) => {
          const Icon = item.icon ?? ACTIVITY_ICONS[item.type] ?? Activity;
          return (
            <li key={item.id} className={styles.activityItem}>
              <span
                className={clsx(styles.activityIcon, styles[`tone-${item.status ?? 'neutral'}`])}
                aria-hidden="true"
              >
                <Icon size={16} />
              </span>
              <div className={styles.activityBody}>
                <p className={styles.activityTitle}>{item.title}</p>
                {item.description && (
                  <p className={styles.activityDescription}>{item.description}</p>
                )}
              </div>
              <time
                className={styles.activityTime}
                dateTime={item.timestamp}
                title={formatDateTime(item.timestamp)}
              >
                {formatRelativeTime(item.timestamp)}
              </time>
            </li>
          );
        })}
      </ol>
    )}
  </Card>
);

export default memo(RecentActivity);
