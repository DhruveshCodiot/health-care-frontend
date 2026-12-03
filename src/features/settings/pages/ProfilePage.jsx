import { useCallback } from 'react';
import { Card, ErrorState, SkeletonCard } from '@/components/common';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import ProfileForm from '../components/ProfileForm';
import ProfileSummaryCard from '../components/ProfileSummaryCard';
import SessionProfile from '../components/SessionProfile';
import SettingsLayout from '../components/SettingsLayout';
import { PROFILE_FROM_SESSION, SETTINGS_MESSAGES } from '../settingsConstants';
import { useProfile } from '../settingsHooks';
import styles from '../components/Settings.module.css';

/** The editable profile of the offline mock mode (mock `/profile`). */
const MockProfile = () => {
  const toast = useToast();
  const { profile, loading, error, reload, save } = useProfile();

  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await save(values);
        toast.success(SETTINGS_MESSAGES.PROFILE_SAVED);
      } catch (saveError) {
        applyApiErrorsToForm(saveError, helpers);
      }
    },
    [save, toast],
  );

  const renderContent = () => {
    if (loading) {
      return (
        <div className={styles.twoColumn}>
          <SkeletonCard lines={5} height={320} />
          <SkeletonCard lines={8} height={420} />
        </div>
      );
    }
    if (error && !profile) {
      return (
        <ErrorState title="Unable to load your profile" message={error.message} onRetry={reload} />
      );
    }
    return (
      <div className={styles.twoColumn}>
        <ProfileSummaryCard profile={profile} />
        <Card
          framed
          title="Personal information"
          subtitle="This information is visible to your colleagues."
        >
          <ProfileForm profile={profile} onSubmit={handleSubmit} />
        </Card>
      </div>
    );
  };

  return renderContent();
};

/** My profile: the signed-in user's current data (see `PROFILE_FROM_SESSION`). */
const ProfilePage = () => (
  <SettingsLayout documentTitle="My Profile">
    {PROFILE_FROM_SESSION ? <SessionProfile /> : <MockProfile />}
  </SettingsLayout>
);

export default ProfilePage;
