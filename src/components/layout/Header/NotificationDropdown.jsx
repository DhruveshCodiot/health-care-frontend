import { useEffect } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { Bell, BellOff, CalendarCheck, CreditCard, FlaskConical, UserPlus } from 'lucide-react';
import Button from '@/components/common/Button';
import DropdownMenu from '@/components/common/Dropdown';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import Skeleton from '@/components/common/Skeleton';
import { ROUTES } from '@/constants/routes';
import { notificationService } from '@/features/notifications/notificationService';
import { useApi } from '@/hooks/useApi';
import { formatRelativeTime } from '@/utils/formatDate';
import styles from './Header.module.css';

const TYPE_ICONS = {
  lab: FlaskConical,
  appointment: CalendarCheck,
  billing: CreditCard,
  admission: UserPlus,
};

const POLL_INTERVAL_MS = 60_000;

const NotificationDropdown = () => {
  const { data, meta, loading, error, execute, setData } = useApi(notificationService.list);
  const notifications = data ?? [];
  const unread = meta?.unread ?? notifications.filter((item) => !item.read).length;

  useEffect(() => {
    const load = () => execute({ limit: 8 }).catch(() => {});
    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [execute]);

  const markAllRead = async () => {
    setData(notifications.map((item) => ({ ...item, read: true })));
    try {
      await notificationService.markAllRead();
    } finally {
      execute({ limit: 8 }).catch(() => {});
    }
  };

  return (
    <DropdownMenu
      label="Notifications"
      width={360}
      trigger={({ triggerProps }) => (
        <button
          type="button"
          className={styles.iconButton}
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          {...triggerProps}
        >
          <Bell size={20} />
          {unread > 0 && <span className={styles.dotBadge}>{unread > 9 ? '9+' : unread}</span>}
        </button>
      )}
    >
      {(close) => (
        <div className={styles.notifications}>
          <div className={styles.notificationsHeader}>
            <strong>Notifications</strong>
            {unread > 0 && (
              <Button size="sm" variant="ghost" onClick={markAllRead}>
                Mark all read
              </Button>
            )}
          </div>
          <div className={styles.notificationsBody}>
            {loading && !data && (
              <div className={styles.notificationsLoading}>
                <Skeleton count={4} height={36} />
              </div>
            )}
            {error && !data && (
              <ErrorState compact message={error.message} onRetry={() => execute({ limit: 8 })} />
            )}
            {data && notifications.length === 0 && (
              <EmptyState
                compact
                icon={BellOff}
                title="No notifications"
                description="You're all caught up."
              />
            )}
            {notifications.length > 0 && (
              <ul>
                {notifications.map((item) => {
                  const Icon = TYPE_ICONS[item.type] ?? Bell;
                  return (
                    <li
                      key={item.id}
                      className={clsx(styles.notification, !item.read && styles.unread)}
                    >
                      <span
                        className={clsx(styles.notificationIcon, styles[`tone-${item.type}`])}
                        aria-hidden="true"
                      >
                        <Icon size={16} />
                      </span>
                      <div className={styles.notificationText}>
                        <p className={styles.notificationTitle}>{item.title}</p>
                        <p className={styles.notificationMessage}>{item.message}</p>
                        <time dateTime={item.createdAt} className={styles.notificationTime}>
                          {formatRelativeTime(item.createdAt)}
                        </time>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link
            to={ROUTES.SETTINGS_NOTIFICATIONS}
            className={styles.notificationsFooter}
            onClick={close}
          >
            Notification settings
          </Link>
        </div>
      )}
    </DropdownMenu>
  );
};

export default NotificationDropdown;
