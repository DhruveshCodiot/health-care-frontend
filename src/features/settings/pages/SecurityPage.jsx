import { useCallback, useState } from 'react';
import { deviceLabel } from '@/features/auth/devicesSlice';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/common';
import { MESSAGES } from '@/constants/messages';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import ActiveSessionsCard from '../components/ActiveSessionsCard';
import ChangePasswordForm from '../components/ChangePasswordForm';
import SettingsLayout from '../components/SettingsLayout';
import TwoStepCard from '../components/TwoStepCard';
import { SETTINGS_MESSAGES } from '../settingsConstants';
import { useActiveSessions, useChangePassword } from '../settingsHooks';

const SecurityPage = () => {
  const toast = useToast();
  const changePassword = useChangePassword();
  const { logoutEverywhere } = useAuth();
  const { sessions, loading, error, reload, revoke } = useActiveSessions();
  const [revoking, setRevoking] = useState(false);

  const handleChangePassword = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await changePassword(values);
        toast.success(MESSAGES.PASSWORD_CHANGED);
        helpers.resetForm();
      } catch (changeError) {
        applyApiErrorsToForm(changeError, helpers);
      }
    },
    [changePassword, toast],
  );

  const handleRevoke = useCallback(
    async (session) => {
      setRevoking(true);
      try {
        await revoke(session.id);
        toast.success(
          SETTINGS_MESSAGES.SESSION_REVOKED,
          `${deviceLabel(session)} has been signed out.`,
        );
      } catch (revokeError) {
        toast.error('Unable to sign out session', revokeError.message);
      } finally {
        setRevoking(false);
      }
    },
    [revoke, toast],
  );

  return (
    <SettingsLayout documentTitle="Security">
      <div className="grid grid-2">
        <Card
          framed
          title="Change password"
          subtitle="Use a strong password you don't use anywhere else."
        >
          <ChangePasswordForm onSubmit={handleChangePassword} />
        </Card>
        <ActiveSessionsCard
          sessions={sessions}
          loading={loading}
          error={error}
          onRetry={reload}
          onRevoke={handleRevoke}
          onRevokeAll={logoutEverywhere}
          revoking={revoking}
        />
        <TwoStepCard />
      </div>
    </SettingsLayout>
  );
};

export default SecurityPage;
