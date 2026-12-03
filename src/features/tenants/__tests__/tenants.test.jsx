import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import ReauthDialog from '@/features/auth/components/ReauthDialog';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { apiUrl } from '@/mocks/utils';
import {
  tenantClinics as seededClinics,
  tenantMembers as seededMembers,
  tenantRoles as seededRoles,
  tenants as seededTenants,
} from '@/mocks/data/tenants';
import PermissionRoute from '@/routes/PermissionRoute';
import { NAVIGATION } from '@/routes/navigationConfig';
import { filterNavigationByPermission } from '@/utils/permissions';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { toClinicPayload, toWorkspaceSlug, workspaceFormatError } from '../tenantHelpers';
import TenantCreatePage from '../pages/TenantCreatePage';
import TenantDetailsPage from '../pages/TenantDetailsPage';
import TenantsPage from '../pages/TenantsPage';
import { tenantService } from '../tenantService';

/** A signed-in platform super admin (workspace /platform). */
const superAdminState = () => {
  const auth = createAuthState();
  return {
    auth: {
      user: { ...auth.user, isSuperAdmin: true, isPlatformStaff: true },
      organization: null,
    },
  };
};

const renderAsSuperAdmin = (ui, options = {}) =>
  renderWithProviders(ui, { preloadedState: superAdminState(), ...options });

const SNAPSHOT = structuredClone({
  tenants: seededTenants,
  clinics: seededClinics,
  members: seededMembers,
  roles: seededRoles,
});
const resetTenants = () => {
  const copy = structuredClone(SNAPSHOT);
  db.tenants.splice(0, db.tenants.length, ...copy.tenants);
  db.tenantClinics.splice(0, db.tenantClinics.length, ...copy.clinics);
  db.tenantMembers.splice(0, db.tenantMembers.length, ...copy.members);
  db.tenantRoles.splice(0, db.tenantRoles.length, ...copy.roles);
};
const org = (code) => db.tenants.find((item) => item.code === code);

describe('tenant helpers', () => {
  it('suggests a valid workspace from the organization name', () => {
    expect(toWorkspaceSlug('Riverbend Physical Therapy & Co.')).toBe(
      'riverbend-physical-therapy-and-co',
    );
    expect(toWorkspaceSlug('  Café Élan  ')).toBe('cafe-elan');
  });

  it('rejects badly formed and reserved workspace names (API: 2-40 characters)', () => {
    expect(workspaceFormatError('a')).toMatch(/at least 2/);
    expect(workspaceFormatError('ab')).toBeNull();
    expect(workspaceFormatError('Bad Name')).toMatch(/lowercase/);
    expect(workspaceFormatError('double--hyphen')).toMatch(/lowercase/);
    expect(workspaceFormatError('-edge')).toMatch(/lowercase/);
    expect(workspaceFormatError('platform')).toMatch(/reserved/);
    expect(workspaceFormatError('patients')).toMatch(/reserved/);
    expect(workspaceFormatError('harbor-spine-2')).toBeNull();
  });

  it('builds the API clinic body: code from the name, address, phone country + digits', () => {
    expect(
      toClinicPayload({
        clinicName: 'Lakeside Physio – North',
        clinicPhone: '(608) 555-0142',
        clinicPhoneCountryId: 233,
        clinicAddress: ' 12 Shore Road ',
        clinicCity: 'Madison',
        clinicState: 'WI',
        clinicPostalCode: '53703',
        clinicTimezone: 'America/Chicago',
      }),
    ).toEqual({
      code: 'lakeside-physio-north',
      name: 'Lakeside Physio – North',
      timezone: 'America/Chicago',
      profile: {
        address: { line1: '12 Shore Road', city: 'Madison', state: 'WI', postalCode: '53703' },
        phoneCountryId: 233,
        phone: '6085550142',
      },
    });
    // an edit that empties the phone clears it
    expect(
      toClinicPayload(
        { clinicName: 'X', clinicPhone: '', clinicPhoneCountryId: 233 },
        { forUpdate: true },
      ).profile.phone,
    ).toBeNull();
  });
});

describe('Tenants (platform console)', () => {
  beforeEach(resetTenants);

  it('is only reachable and listed in the menu for platform staff', () => {
    const orgAdmin = createAuthState().user;
    const sections = (user) =>
      NAVIGATION.flatMap((group) => filterNavigationByPermission(group.items, user)).map(
        (item) => item.key,
      );
    expect(sections(orgAdmin)).not.toContain('tenants');
    expect(sections({ ...orgAdmin, isPlatformStaff: true, isSuperAdmin: true })).toContain(
      'tenants',
    );

    renderWithProviders(
      <PermissionRoute platformOnly>
        <p>Tenant console</p>
      </PermissionRoute>,
    );
    expect(screen.queryByText('Tenant console')).not.toBeInTheDocument();
  });

  it('lists organizations with their workspace, owner and clinic, and searches them', async () => {
    const { user } = renderAsSuperAdmin(<TenantsPage />);

    expect((await screen.findAllByText('Harbor Spine & Sports'))[0]).toBeInTheDocument();
    expect(screen.getAllByText('/harbor-spine')[0]).toBeInTheDocument();
    expect(screen.getAllByText('daniel@harborspine.test')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Harbor Spine – Waterfront')[0]).toBeInTheDocument();
    const metrics = screen.getByRole('region', { name: 'Tenant metrics' });
    expect(within(metrics).getByText(String(SNAPSHOT.tenants.length))).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox'), 'kensington');
    await waitFor(() => expect(screen.queryAllByText('Harbor Spine & Sports')).toHaveLength(0));
    expect(screen.getAllByText('Kensington Movement Clinic')[0]).toBeInTheDocument();
  });

  it('shows "Invited" until the owner has signed in, and filters by it', async () => {
    const { user } = renderAsSuperAdmin(<TenantsPage />);
    await screen.findAllByText('Harbor Spine & Sports');
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'invited');
    await waitFor(() => expect(screen.queryAllByText('Harbor Spine & Sports')).toHaveLength(0));
    expect(screen.getAllByText('Kensington Movement Clinic')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Peak Performance PT')[0]).toBeInTheDocument();
  });

  it('suspends a tenant after confirmation (POST /suspend)', async () => {
    const { user } = renderAsSuperAdmin(<TenantsPage />);
    await screen.findAllByText('Harbor Spine & Sports');

    await user.click(screen.getAllByRole('button', { name: 'Suspend Harbor Spine & Sports' })[0]);
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Suspend tenant' }));

    await waitFor(() => expect(org('harbor-spine').status).toBe('suspended'));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});

describe('New tenant form', () => {
  beforeEach(resetTenants);

  const fillForm = async (user, { email = 'Nina@Lakeside.test', name = 'Nina Patel' } = {}) => {
    await user.type(screen.getByLabelText(/^Organization name/), 'Lakeside Physio');
    await user.type(screen.getByLabelText(/^Full name/), name);
    await user.type(screen.getByLabelText(/^Work email/), email);
    await user.type(screen.getByLabelText(/^Temporary password/), 'Blue-Harbor-Lantern-77');
    await user.type(screen.getByLabelText(/^Confirm password/), 'Blue-Harbor-Lantern-77');
    await user.type(screen.getByLabelText(/^Clinic name/), 'Lakeside Physio – North');
    await user.type(screen.getByLabelText(/^Street address/), '12 Shore Road');
    const state = screen.getByRole('combobox', { name: /^State/ });
    await user.type(state, 'Wiscon');
    await user.click(await screen.findByRole('option', { name: /Wisconsin/ }));
    await user.type(screen.getByRole('combobox', { name: /^City/ }), 'Madison');
    await user.type(screen.getByLabelText(/^ZIP code/), '53703');
    await screen.findAllByText(/^Available ·/);
  };

  it('validates required fields, US address and the password rules', async () => {
    const { user } = renderAsSuperAdmin(<TenantCreatePage />);

    await user.click(screen.getByRole('button', { name: 'Create Tenant' }));
    expect(await screen.findByText('Organization name is required')).toBeInTheDocument();
    expect(screen.getByText('Admin name is required')).toBeInTheDocument();
    expect(screen.getByText('Work email is required')).toBeInTheDocument();
    expect(screen.getByText('Clinic name is required')).toBeInTheDocument();
    expect(screen.getByText('City is required')).toBeInTheDocument();
    expect(screen.getByText('Select a state')).toBeInTheDocument();
    expect(screen.getByText('ZIP code is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^ZIP code/), '9720');
    await user.type(screen.getByLabelText(/^Phone$/), '555-01');
    await user.type(screen.getByLabelText(/^Full name/), 'Olivia Stone');
    await user.type(screen.getByLabelText(/^Temporary password/), 'olivia-secret-123');
    await user.tab();
    expect(
      await screen.findByText("Password can't contain the admin's name or email"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Enter a ZIP code like/)).toBeInTheDocument();
    expect(screen.getByText('Enter a 10-digit number')).toBeInTheDocument();
  });

  it('suggests the workspace from the name and flags one that is taken', async () => {
    const { user } = renderAsSuperAdmin(<TenantCreatePage />);

    await user.type(screen.getByLabelText(/^Organization name/), 'Lakeside Physio');
    expect(screen.getByLabelText(/^Workspace name/)).toHaveValue('lakeside-physio');
    expect((await screen.findAllByText(/^Available ·/))[0]).toBeInTheDocument();

    const workspace = screen.getByLabelText(/^Workspace name/);
    await user.clear(workspace);
    await user.type(workspace, 'riverbend');
    expect(
      (await screen.findAllByText('This workspace name is already taken'))[0],
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Tenant' })).toBeDisabled();
  });

  it('previews and creates the organization, owner, first clinic and default roles', async () => {
    const { user } = renderAsSuperAdmin(<TenantCreatePage />);
    // the default roles from GET /platform/role-templates
    for (const name of ['Owner', 'Clinic Manager', 'Doctor'])
      expect(await screen.findByText(name)).toBeInTheDocument();

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Create Tenant' }));

    expect(await screen.findByText('Lakeside Physio is ready')).toBeInTheDocument();
    expect(screen.getAllByText(/\/lakeside-physio$/)[0]).toBeInTheDocument();
    expect(screen.getByText('Owner, Clinic Manager, Doctor')).toBeInTheDocument();

    const created = org('lakeside-physio');
    expect(created).toMatchObject({
      name: 'Lakeside Physio',
      status: 'active',
      ownerActivated: false,
      owner: { fullName: 'Nina Patel', email: 'nina@lakeside.test' },
      activeClinics: 1,
      clinicLimit: 1,
    });
    expect(db.tenantClinics.find((clinic) => clinic.organizationId === created.id)).toMatchObject({
      code: 'lakeside-physio-north',
      profile: { address: { city: 'Madison', state: 'WI', postalCode: '53703' } },
    });
    // the first clinic gets its location ids (Madison was typed, so no city id)
    const { address } = db.tenantClinics.find(
      (clinic) => clinic.organizationId === created.id,
    ).profile;
    expect(address).toMatchObject({ countryId: 233, stateId: expect.any(Number) });
    expect(address).not.toHaveProperty('cityId');
    expect(
      db.tenantRoles.filter((role) => role.organizationId === created.id).map((role) => role.code),
    ).toEqual(['owner', 'clinic_manager', 'doctor']);
    // the password is never stored
    expect(JSON.stringify(db.tenants)).not.toContain('Blue-Harbor-Lantern-77');
  });

  it('puts the API conflict on the email field when the email already has an account', async () => {
    const { user } = renderAsSuperAdmin(<TenantCreatePage />);
    await fillForm(user, { email: 'owner@riverbend.test', name: 'Olivia Owner' });
    await user.click(screen.getByRole('button', { name: 'Create Tenant' }));
    expect(
      (await screen.findAllByText('This email already has an account'))[0],
    ).toBeInTheDocument();
  });
});

describe('Tenant details', () => {
  beforeEach(resetTenants);

  const openTenant = (id = 'TN-1004', extra = null) =>
    renderAsSuperAdmin(
      <>
        <TenantDetailsPage />
        {extra}
      </>,
      { route: `/tenants/${id}`, path: '/tenants/:id' },
    );

  it('shows the organization, owner and primary clinic', async () => {
    openTenant();
    expect(
      await screen.findByRole('heading', { name: 'Harbor Spine & Sports' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Daniel Okafor').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/daniel@harborspine\.test/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\/harbor-spine$/).length).toBeGreaterThan(0);
    expect(await screen.findByText('Harbor Spine – Waterfront')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Clinics/ })).toHaveTextContent('4');
    expect(screen.getByRole('tab', { name: /Users/ })).toHaveTextContent('58');
  });

  it('lists every clinic from GET /clinics', async () => {
    const { user } = openTenant();
    await user.click(await screen.findByRole('tab', { name: /Clinics/ }));
    const list = await screen.findByRole('list', { name: 'Clinics' });
    expect(within(list).getByText('Primary')).toBeInTheDocument();
    db.tenantClinics
      .filter((clinic) => clinic.organizationId === 'TN-1004')
      .forEach((clinic) => expect(within(list).getByText(clinic.name)).toBeInTheDocument());
  });

  it('lists users with their roles, search and status filter', async () => {
    const { user } = openTenant();
    await user.click(await screen.findByRole('tab', { name: /Users/ }));
    const panel = screen.getByRole('tabpanel');
    expect((await within(panel).findAllByText('Doctor')).length).toBeGreaterThan(0);

    await user.type(screen.getByRole('searchbox'), 'Okafor');
    expect((await within(panel).findAllByText('daniel@harborspine.test')).length).toBeGreaterThan(
      0,
    );
    await user.clear(screen.getByRole('searchbox'));

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'suspended');
    await waitFor(() =>
      expect(within(panel).queryAllByText('daniel@harborspine.test')).toHaveLength(0),
    );
  });

  it('turns permissions off and saves them; Administration stays on', async () => {
    const { user } = openTenant();
    await user.click(await screen.findByRole('tab', { name: /Module access/ }));

    const admin = await screen.findByRole('switch', { name: /View staff/ });
    expect(admin).toBeChecked();
    expect(admin).toBeDisabled();

    const exportsSwitch = screen.getByRole('switch', { name: /Run data exports/ });
    expect(exportsSwitch).toBeChecked();
    const save = screen.getByRole('button', { name: 'Save module access' });
    expect(save).toBeDisabled();

    await user.click(exportsSwitch);
    expect(screen.getByText(/Unsaved changes/)).toBeInTheDocument();
    await user.click(save);

    await waitFor(() =>
      expect(org('harbor-spine').enabledPermissions).not.toContain('exports.run'),
    );
    expect(org('harbor-spine').enabledPermissions).toContain('members.read');
    await waitFor(() => expect(screen.queryByText(/Unsaved changes/)).not.toBeInTheDocument());
  });

  it('discards unsaved module changes', async () => {
    const { user } = openTenant();
    await user.click(await screen.findByRole('tab', { name: /Module access/ }));
    const clinical = await screen.findByRole('switch', { name: /Write clinical notes/ });
    await user.click(clinical);
    expect(clinical).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(clinical).toBeChecked();
  });

  it('asks the user to confirm it is them when the API wants re-authentication, then retries', async () => {
    let attempts = 0;
    server.use(
      http.post(apiUrl('/platform/organizations/:id/suspend'), () => {
        attempts += 1;
        if (attempts === 1)
          return HttpResponse.json(
            {
              error: {
                code: 'reauthentication_required',
                message: 'Confirm your identity to continue',
              },
            },
            { status: 403 },
          );
        return HttpResponse.json({
          data: { ...org('harbor-spine'), status: 'suspended' },
          message: 'Organization suspended',
        });
      }),
      http.post(apiUrl('/auth/reauthenticate'), async ({ request }) => {
        const { password, code } = await request.json();
        return password === 'My-Password-2026' && code === '123456'
          ? HttpResponse.json({ data: null, message: 'Re-authenticated' })
          : HttpResponse.json(
              { error: { code: 'invalid_credentials', message: 'Incorrect password' } },
              { status: 401 },
            );
      }),
    );
    const { user } = openTenant('TN-1004', <ReauthDialog />);
    await user.click(await screen.findByRole('button', { name: 'Suspend' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Suspend tenant',
      }),
    );

    const confirm = await screen.findByRole('dialog', { name: "Confirm it's you" });
    await user.type(within(confirm).getByLabelText(/^Your password/), 'My-Password-2026');
    await user.click(within(confirm).getAllByRole('textbox')[0]);
    await user.keyboard('123456');
    await user.click(within(confirm).getByRole('button', { name: 'Confirm and continue' }));

    await waitFor(() => expect(attempts).toBe(2));
    expect(await screen.findByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: "Confirm it's you" })).not.toBeInTheDocument();
  });
});

describe('Clinic limit', () => {
  beforeEach(resetTenants);

  const openClinics = async (id) => {
    const rendered = renderAsSuperAdmin(<TenantDetailsPage />, {
      route: `/tenants/${id}`,
      path: '/tenants/:id',
    });
    await rendered.user.click(await screen.findByRole('tab', { name: /Clinics/ }));
    await screen.findByRole('list', { name: 'Clinics' });
    return rendered;
  };

  it('new tenants allow one clinic unless a higher limit is set', async () => {
    const { user } = renderAsSuperAdmin(<TenantCreatePage />);
    const limit = screen.getByLabelText(/^Clinics allowed/);
    expect(limit).toHaveValue(1);
    await user.clear(limit);
    await user.type(limit, '0');
    await user.tab();
    expect(await screen.findByText('Allow at least 1 clinic')).toBeInTheDocument();
  });

  it('blocks adding a clinic at the limit, then allows it after the limit is raised', async () => {
    // Riverbend Demo: 1 of 1 clinics
    const { user } = await openClinics('TN-1003');
    expect(screen.getByText(/Limit reached/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add clinic' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Change limit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Clinic limit' });
    const input = within(dialog).getByLabelText(/^Clinics allowed/);
    await user.clear(input);
    await user.type(input, '2');
    await user.click(within(dialog).getByRole('button', { name: 'Save limit' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(org('riverbend-demo').clinicLimit).toBe(2);

    const add = screen.getByRole('button', { name: 'Add clinic' });
    expect(add).toBeEnabled();
    await user.click(add);
    const addDialog = await screen.findByRole('dialog', { name: 'Add clinic' });
    // state and time zone default from the primary clinic
    expect(within(addDialog).getByRole('combobox', { name: /^State/ })).toHaveValue('Texas');
    await user.type(within(addDialog).getByLabelText(/^Clinic name/), 'Riverbend Demo – South');
    await user.type(within(addDialog).getByLabelText(/^Street address/), '9 River Road');
    await user.type(within(addDialog).getByLabelText(/^ZIP code/), '78704');
    await user.click(within(addDialog).getByRole('button', { name: 'Add clinic' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Riverbend Demo – South')).toBeInTheDocument();
    expect(org('riverbend-demo').activeClinics).toBe(2);
    // the organization was refreshed: at the new limit again
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add clinic' })).toBeDisabled());
  });

  it("can't lower the limit below the clinics the tenant already has", async () => {
    // Harbor Spine: 4 clinics
    const { user } = await openClinics('TN-1004');
    await user.click(screen.getByRole('button', { name: 'Change limit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Clinic limit' });
    const input = within(dialog).getByLabelText(/^Clinics allowed/);
    await user.clear(input);
    await user.type(input, '2');
    await user.click(within(dialog).getByRole('button', { name: 'Save limit' }));
    expect(await within(dialog).findByText('The tenant already has 4 clinics')).toBeInTheDocument();
  });

  it('the API refuses a clinic over the limit (409 clinic_limit_reached)', async () => {
    renderWithProviders(<div />);
    await expect(
      tenantService.addClinic('TN-1003', {
        code: 'over-the-limit',
        name: 'Over the limit',
        timezone: 'America/Chicago',
      }),
    ).rejects.toMatchObject({ status: 409, code: 'clinic_limit_reached' });
    expect(org('riverbend-demo').activeClinics).toBe(1);
  });
});
