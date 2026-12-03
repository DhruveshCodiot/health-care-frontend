import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import EmailSettingsCard from '@/features/emailSettings/components/EmailSettingsCard';
import { EMAIL_SCOPES } from '@/features/emailSettings/emailSettingsConstants';
import { useEmailSettings } from '@/features/emailSettings/emailSettingsHooks';
import { usePlatformAccess } from '@/features/platform/platformHooks';
import SettingsLayout from '../components/SettingsLayout';

/**
 * Settings > Email configuration (platform console): SMTP or Amazon SES for platform e-mail
 * (new tenant owners, platform staff) and the default for tenants without their own settings.
 * Each tenant's own settings are on its tenant page. Editing needs "Tenants: Edit".
 */
const EmailConfigurationPage = () => {
  const { can } = usePlatformAccess();
  const email = useEmailSettings(EMAIL_SCOPES.PLATFORM);
  return (
    <SettingsLayout documentTitle="Email configuration · Settings">
      <EmailSettingsCard
        scope={EMAIL_SCOPES.PLATFORM}
        email={email}
        readOnly={!can(PP.TENANTS_EDIT)}
      />
    </SettingsLayout>
  );
};

export default EmailConfigurationPage;
