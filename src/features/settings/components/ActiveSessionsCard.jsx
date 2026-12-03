import { LogOut, Monitor, Smartphone, Tablet } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Skeleton,
} from '@/components/common';
import { deviceLabel } from '@/features/auth/devicesSlice';
import { useModal } from '@/hooks/useModal';
import { formatRelativeTime } from '@/utils/formatDate';

import styles from './Settings.module.css';

const DEVICE_ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor };

const EVERYWHERE = 'everywhere';

/**
 * Signed-in devices for the current user (browser, system, IP and last activity as the API
 * recorded them), with "sign out" for any other session and "sign out everywhere".
 * `onRevoke(session)` / `onRevokeAll()` perform the API call and should throw on failure.
 */
const ActiveSessionsCard = ({
  sessions,
  loading,
  error,
  onRetry,
  onRevoke,
  onRevokeAll,
  revoking,
}) => {
  const confirm = useModal();
  const everywhere = confirm.data === EVERYWHERE;

  const handleConfirm = async () => {
    try {
      await (everywhere ? onRevokeAll() : onRevoke(confirm.data));
    } finally {
      confirm.close();
    }
  };

  const renderBody = () => {
    if (loading) return <Skeleton count={3} height={44} />;
    if (error) return <ErrorState compact message={error.message} onRetry={onRetry} />;
    if (sessions.length === 0) return <EmptyState compact title="No active sessions" />;
    return (
      <ul className={styles.sessions}>
        {sessions.map((session) => {
          const Icon = DEVICE_ICONS[session.deviceType] ?? Monitor;
          return (
            <li key={session.id} className={styles.session}>
              <span className={styles.sessionIcon} aria-hidden="true">
                <Icon size={18} />
              </span>
              <div className={styles.sessionText}>
                <span className={styles.sessionTitle}>
                  {deviceLabel(session)}
                  {session.current && (
                    <Badge variant="success" size="sm">
                      This device
                    </Badge>
                  )}
                </span>
                <span className={styles.sessionMeta} title={session.userAgent || undefined}>
                  {[
                    session.ip,
                    session.lastActiveAt && `Active ${formatRelativeTime(session.lastActiveAt)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              {!session.current && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={LogOut}
                  onClick={() => confirm.open(session)}
                  aria-label={`Sign out ${deviceLabel(session)}`}
                >
                  Sign out
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <Card
      title="Active sessions"
      subtitle="Devices currently signed in to your account."
      actions={
        onRevokeAll &&
        sessions.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => confirm.open(EVERYWHERE)}>
            Sign out everywhere
          </Button>
        )
      }
    >
      {renderBody()}
      <ConfirmDialog
        open={confirm.isOpen}
        title={everywhere ? 'Sign out on every device?' : 'Sign out this device?'}
        message={
          everywhere
            ? 'Every session ends, including this one. You will need to sign in again.'
            : confirm.data
              ? `${deviceLabel(confirm.data)} will need to sign in again.`
              : ''
        }
        confirmLabel={everywhere ? 'Sign out everywhere' : 'Sign out'}
        loading={revoking}
        onConfirm={handleConfirm}
        onCancel={confirm.close}
      />
    </Card>
  );
};

export default ActiveSessionsCard;
