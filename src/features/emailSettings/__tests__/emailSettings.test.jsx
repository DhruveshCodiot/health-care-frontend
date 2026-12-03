import { beforeEach, describe, expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { SETTINGS_TABS } from '@/features/settings/settingsConstants';
import { resetEmailSettings } from '@/mocks/handlers/emailSettingsHandlers';
import { filterNavigationByPermission } from '@/utils/permissions';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import TenantEmailSettings from '../components/TenantEmailSettings';
import { EMAIL_SCOPES, SECRET_ACTIONS } from '../emailSettingsConstants';
import { toEmailFormValues, toEmailPayload } from '../emailSettingsService';
import EmailConfigurationPage from '@/features/settings/pages/EmailConfigurationPage';

/** Platform staff; `platformPermissions: null` = super admin (everything). */
const platformState = (platformPermissions = null) => {
  const auth = createAuthState();
  return {
    auth: {
      user: {
        ...auth.user,
        isSuperAdmin: !platformPermissions,
        isPlatformStaff: true,
        platformPermissions,
      },
      organization: null,
    },
  };
};

const renderPlatform = (permissions) =>
  renderWithProviders(<EmailConfigurationPage />, {
    preloadedState: platformState(permissions),
  });

const TENANT = { id: 'TN-ZYDUS', organizationName: 'Zydus Hospitals' };
const renderTenant = () =>
  renderWithProviders(<TenantEmailSettings tenant={TENANT} canOpenPlatform />, {
    preloadedState: platformState(),
  });

const replaceValue = async (user, label, value) => {
  const input = screen.getByLabelText(label, { exact: false, selector: 'input' });
  await user.clear(input);
  if (value) await user.type(input, value);
};

beforeEach(() => resetEmailSettings());

describe('email settings payload', () => {
  const stored = {
    source: 'custom',
    provider: 'smtp',
    fromName: 'Zydus',
    fromAddress: 'no-reply@zydus.com',
    smtp: {
      host: 'smtp.zydus.com',
      port: 465,
      secure: true,
      username: 'mailer',
      passwordSet: true,
    },
    ses: { region: 'ap-south-1', accessKeyId: null, secretAccessKeySet: false },
  };

  it('keeps, replaces or removes the stored secret', () => {
    const values = toEmailFormValues(stored, EMAIL_SCOPES.TENANT);
    expect(values.smtp.passwordAction).toBe(SECRET_ACTIONS.KEEP);
    expect(values.smtp.port).toBe('465');

    const keep = toEmailPayload(values, stored, EMAIL_SCOPES.TENANT);
    expect(keep).toMatchObject({ source: 'custom', provider: 'smtp' });
    expect(keep.smtp).not.toHaveProperty('password');

    const replace = toEmailPayload(
      {
        ...values,
        smtp: { ...values.smtp, passwordAction: SECRET_ACTIONS.REPLACE, password: 'n3w' },
      },
      stored,
      EMAIL_SCOPES.TENANT,
    );
    expect(replace.smtp.password).toBe('n3w');

    const remove = toEmailPayload(
      { ...values, smtp: { ...values.smtp, passwordAction: SECRET_ACTIONS.REMOVE } },
      stored,
      EMAIL_SCOPES.TENANT,
    );
    expect(remove.smtp.password).toBeNull();
  });

  it('sends only the source when a tenant uses the platform default', () => {
    const values = toEmailFormValues({ ...stored, source: 'platform' }, EMAIL_SCOPES.TENANT);
    expect(values.provider).toBe('platform');
    expect(toEmailPayload(values, stored, EMAIL_SCOPES.TENANT)).toEqual({ source: 'platform' });
  });
});

describe('Settings > Email configuration (platform)', () => {
  it("starts from the server's .env values and saves them to manage e-mail here", async () => {
    const user = userEvent.setup();
    renderPlatform();

    expect(await screen.findByText(/Save this form to manage e-mail here/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /SMTP/ })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /Platform default/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Host/, { selector: 'input' })).toHaveValue(
      'smtp.medicare-hms.com',
    );
    // the stored password is masked, never shown
    expect(screen.getByLabelText('Stored, ending k9Qe')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Managed here, sending with/)).toBeInTheDocument();
    expect(screen.getByText(/Every tenant uses these settings/)).toBeInTheDocument();
  });

  it('switches to Amazon SES and checks the key pair', async () => {
    const user = userEvent.setup();
    renderPlatform();
    await user.click(await screen.findByRole('radio', { name: /Amazon SES/ }));

    expect(screen.getByRole('combobox', { name: /AWS region/ })).toHaveValue('us-east-1');
    await user.type(screen.getByLabelText(/Secret access key/, { selector: 'input' }), 'abc123');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Enter the access key ID that goes with the secret key'),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/Access key ID/, { selector: 'input' }),
      'AKIAIOSFODNN7EXAMPLE',
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/sending with/)).toHaveTextContent('Amazon SES');
    // the new secret is stored and masked
    expect(screen.getByLabelText('Stored, ending c123')).toBeInTheDocument();
  });

  it('removes a stored password only when saved, and can undo it', async () => {
    const user = userEvent.setup();
    renderPlatform();
    await user.click(await screen.findByRole('button', { name: 'Remove password' }));
    expect(screen.getByText('Removed when you save')).toBeInTheDocument();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(screen.getByLabelText('Stored, ending k9Qe')).toBeInTheDocument();
  });

  it('sends a test e-mail and shows why it failed', async () => {
    const user = userEvent.setup();
    renderPlatform();
    await screen.findByText(/Save this form/);
    await replaceValue(user, 'Host', 'bad.mail.example.com');
    await user.click(screen.getByRole('button', { name: /Send test e-mail/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Send a test e-mail' });
    expect(within(dialog).getByText(/including changes you have not saved/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Send to/)).toHaveValue('admin@medicare.com');
    await user.click(within(dialog).getByRole('button', { name: 'Send test' }));
    expect(await within(dialog).findByText('Not delivered')).toBeInTheDocument();
    expect(within(dialog).getByText(/ECONNREFUSED/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await replaceValue(user, 'Host', 'smtp.office365.com');
    await user.click(screen.getByRole('button', { name: /Send test e-mail/ }));
    const again = await screen.findByRole('dialog', { name: 'Send a test e-mail' });
    await user.click(within(again).getByRole('button', { name: 'Send test' }));
    expect(await within(again).findByText('Delivered to admin@medicare.com')).toBeInTheDocument();
  });

  it('is a Settings tab for platform staff only', async () => {
    renderPlatform();
    const tabs = await screen.findByRole('navigation', { name: 'Settings sections' });
    expect(within(tabs).getByRole('link', { name: /Email configuration/ })).toBeInTheDocument();

    const hospital = createAuthState();
    expect(
      filterNavigationByPermission(SETTINGS_TABS, hospital.user).map((tab) => tab.key),
    ).not.toContain('email');
  });

  it('is read-only without "Tenants: Edit"', async () => {
    renderPlatform(['tenants.view']);
    expect(await screen.findByText(/Save this form/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Amazon SES/ })).toBeDisabled();
  });
});

describe('Tenant e-mail settings', () => {
  it('uses the platform default until the tenant gets its own SMTP settings', async () => {
    const user = userEvent.setup();
    renderTenant();

    expect(
      await screen.findByText(/Zydus Hospitals uses the platform's e-mail settings/),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Platform default/ })).toBeChecked();
    expect(screen.queryByLabelText(/From address/)).not.toBeInTheDocument();
    expect(
      screen.getByText('MediCare HMS <no-reply@medicare-hms.com>', { selector: 'dd' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /SMTP/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('From name is required')).toBeInTheDocument();
    expect(screen.getByText('Host is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/From name/), 'Zydus Hospitals');
    await user.type(screen.getByLabelText(/From address/), 'no-reply@zydus.com');
    await user.type(screen.getByLabelText(/Host/, { selector: 'input' }), 'smtp.zydus.com');
    await user.type(screen.getByLabelText(/Username/), 'mailer@zydus.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the password for this username')).toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: /SSL\/TLS/ }));
    expect(screen.getByLabelText(/Port/)).toHaveValue('465');
    await user.type(screen.getByLabelText(/^Password/, { selector: 'input' }), 'S3cret!x35G');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/Zydus Hospitals sends with its own/)).toHaveTextContent(
      'no-reply@zydus.com',
    );
    expect(screen.getByLabelText('Stored, ending x35G')).toBeInTheDocument();
  });

  it('goes back to the platform default and keeps its own settings for later', async () => {
    const user = userEvent.setup();
    const view = renderTenant();
    await user.click(await screen.findByRole('radio', { name: /Amazon SES/ }));
    await user.type(screen.getByLabelText(/From name/), 'Zydus');
    await user.type(screen.getByLabelText(/From address/), 'mail@zydus.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/sends with its own/)).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Platform default/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/uses the platform's e-mail settings/)).toBeInTheDocument();

    view.unmount();
    renderTenant();
    await user.click(await screen.findByRole('radio', { name: /Amazon SES/ }));
    await waitFor(() =>
      expect(screen.getByLabelText(/From address/)).toHaveValue('mail@zydus.com'),
    );
  });
});
