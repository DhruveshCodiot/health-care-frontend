import { LogOut, ShieldOff } from 'lucide-react';
import Button from '@/components/common/Button';
import { APP_CONFIG } from '@/config/app.config';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import AuthHeader from '../components/AuthHeader';
import styles from '../components/Auth.module.css';

/**
 * Signed in, but nothing to open: no active practice membership (e.g. suspended), or a
 * role this app does not support yet.
 */
const NoAccessPage = () => {
  useDocumentTitle('No access');
  const { user, organization, logout } = useAuth();
  const roles = user?.apiRoles ?? [];
  const reason = organization
    ? `Your role${roles.length ? ` (${roles.join(', ')})` : ''} in ${organization.name} doesn't have access to ${APP_CONFIG.shortName} yet.`
    : "Your account isn't active in any practice right now.";

  return (
    <>
      <span className={styles.mfaIcon} aria-hidden="true">
        <ShieldOff size={26} />
      </span>
      <AuthHeader title="No access" subtitle={reason} />
      <p className={styles.resultMessage}>
        Signed in as <strong>{user?.email}</strong>. Ask your practice administrator to check your
        membership and roles.
      </p>
      <div className={styles.form}>
        <Button size="lg" fullWidth variant="outline" icon={LogOut} onClick={logout}>
          Sign out
        </Button>
      </div>
    </>
  );
};

export default NoAccessPage;
