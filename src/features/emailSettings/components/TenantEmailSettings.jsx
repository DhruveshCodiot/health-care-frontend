import { EMAIL_SCOPES } from '../emailSettingsConstants';
import { useEmailSettings } from '../emailSettingsHooks';
import EmailSettingsCard from './EmailSettingsCard';

/**
 * Tenant details "E-mail" tab: the organization's own SMTP / Amazon SES settings, or the
 * platform default. Everything the organization sends (new user invitations, password resets,
 * reminders) goes out with these.
 */
const TenantEmailSettings = ({ tenant, readOnly = false, canOpenPlatform = false }) => {
  const email = useEmailSettings(EMAIL_SCOPES.TENANT, tenant.id);
  return (
    <EmailSettingsCard
      scope={EMAIL_SCOPES.TENANT}
      tenantName={tenant.organizationName}
      email={email}
      readOnly={readOnly}
      canOpenPlatform={canOpenPlatform}
    />
  );
};

export default TenantEmailSettings;
