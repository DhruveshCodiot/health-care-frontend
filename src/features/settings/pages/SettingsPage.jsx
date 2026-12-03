import { useCallback } from 'react';
import { Card, ErrorState, SkeletonCard } from '@/components/common';
import { ThemeCustomizer } from '@/components/layout/Customizer';
import { PERMISSIONS } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import { formatDateTime } from '@/utils/formatDate';
import GeneralSettingsForm from '../components/GeneralSettingsForm';
import SettingsLayout from '../components/SettingsLayout';
import { SETTINGS_MESSAGES } from '../settingsConstants';
import { useHospitalSettings } from '../settingsHooks';
import { toSettingsPayload } from '../settingsUtils';
import styles from '../components/Settings.module.css';

const SettingsPage = () => {
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.SETTINGS_WRITE);
  const toast = useToast();
  const { settings, loading, error, reload, save } = useHospitalSettings();

  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await save(toSettingsPayload(values));
        toast.success(SETTINGS_MESSAGES.SETTINGS_SAVED);
      } catch (saveError) {
        applyApiErrorsToForm(saveError, helpers);
      }
    },
    [save, toast],
  );

  const renderHospitalSettings = () => {
    if (loading) return <SkeletonCard lines={8} height={360} />;
    if (error && !settings) {
      return (
        <ErrorState title="Unable to load settings" message={error.message} onRetry={reload} />
      );
    }
    return (
      <Card
        framed
        title="Hospital & general"
        subtitle={
          settings?.updatedAt
            ? `Last updated ${formatDateTime(settings.updatedAt)}${settings.updatedBy ? ` by ${settings.updatedBy}` : ''}`
            : undefined
        }
      >
        <GeneralSettingsForm settings={settings} readOnly={!canWrite} onSubmit={handleSubmit} />
      </Card>
    );
  };

  return (
    <SettingsLayout documentTitle="General settings">
      {renderHospitalSettings()}

      <Card
        title="Appearance"
        subtitle="Theme, colour, density, layout and direction. Saved automatically on this device."
      >
        <div className={styles.appearance}>
          <ThemeCustomizer />
        </div>
      </Card>
    </SettingsLayout>
  );
};

export default SettingsPage;
