import { useCallback } from 'react';
import { Card, ErrorState, SkeletonCard } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import NotificationPreferencesForm from '../components/NotificationPreferencesForm';
import SettingsLayout from '../components/SettingsLayout';
import { SETTINGS_MESSAGES } from '../settingsConstants';
import { useNotificationPreferences } from '../settingsHooks';

const NotificationSettingsPage = () => {
  const toast = useToast();
  const { preferences, loading, error, reload, save } = useNotificationPreferences();

  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await save(values);
        toast.success(SETTINGS_MESSAGES.PREFERENCES_SAVED);
      } catch (saveError) {
        applyApiErrorsToForm(saveError, helpers);
      }
    },
    [save, toast],
  );

  const renderContent = () => {
    if (loading) return <SkeletonCard lines={7} height={360} />;
    if (error && !preferences) {
      return (
        <ErrorState
          title="Unable to load notification preferences"
          message={error.message}
          onRetry={reload}
        />
      );
    }
    return (
      <Card
        framed
        title="Notification preferences"
        subtitle="Choose how you are notified for each type of event."
      >
        <NotificationPreferencesForm preferences={preferences} onSubmit={handleSubmit} />
      </Card>
    );
  };

  return <SettingsLayout documentTitle="Notification settings">{renderContent()}</SettingsLayout>;
};

export default NotificationSettingsPage;
