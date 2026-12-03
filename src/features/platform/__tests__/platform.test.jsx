import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_PLATFORM_PERMISSIONS, hasPlatformPermission } from '@/constants/platformPermissions';
import { authService } from '@/features/auth/authService';
import { toAppUser } from '@/features/auth/sessionMapping';
import { MOCK_PASSWORD } from '@/mocks/auth/authMock';
import TenantsPage from '@/features/tenants/pages/TenantsPage';
import { db } from '@/mocks/db';
import { findPlatformAccess, platformRoles, platformStaff } from '@/mocks/data/platform';
import PermissionRoute from '@/routes/PermissionRoute';
import { NAVIGATION } from '@/routes/navigationConfig';
import { filterNavigationByPermission } from '@/utils/permissions';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import PlatformRoleFormPage from '../pages/PlatformRoleFormPage';
import PlatformRolesPage from '../pages/PlatformRolesPage';
import PlatformStaffPage from '../pages/PlatformStaffPage';
import TenantDashboardPage from '../pages/TenantDashboardPage';
import { togglePermission } from '../platformHelpers';
import { platformService } from '../platformService';

const SUPPORT = platformRoles.find((role) => role.name === 'Support Agent').permissions;
const ONBOARDING = platformRoles.find((role) => role.name === 'Onboarding Specialist').permissions;

/** A platform user; `platformPermissions` undefined = unrestricted super admin. */
const platformState = (platformPermissions) => {
  const auth = createAuthState();
  return {
    auth: {
      user: {
        ...auth.user,
        email: 'superadmin@flowehr.test',
        isPlatformStaff: true,
        isSuperAdmin: !platformPermissions,
        ...(platformPermissions ? { platformPermissions, permissions: [] } : {}),
      },
      organization: null,
    },
  };
};

const renderAs = (ui, platformPermissions, options = {}) =>
  renderWithProviders(ui, { preloadedState: platformState(platformPermissions), ...options });

const ROLES_SNAPSHOT = platformRoles.map((role) => ({
  ...role,
  permissions: [...role.permissions],
}));
const STAFF_SNAPSHOT = platformStaff.map((member) => ({
  ...member,
  extraPermissions: [...member.extraPermissions],
}));
const reset = () => {
  db.platformRoles.splice(
    0,
    db.platformRoles.length,
    ...ROLES_SNAPSHOT.map((role) => ({ ...role, permissions: [...role.permissions] })),
  );
  db.platformStaff.splice(
    0,
    db.platformStaff.length,
    ...STAFF_SNAPSHOT.map((member) => ({
      ...member,
      extraPermissions: [...member.extraPermissions],
    })),
  );
};

describe('platform permissions', () => {
  it('turning on an action also grants View; turning View off clears the module', () => {
    expect(togglePermission([], 'tenants', 'create', true)).toEqual([
      'tenants.view',
      'tenants.create',
    ]);
    expect(
      togglePermission(['tenants.view', 'tenants.create', 'staff.view'], 'tenants', 'view', false),
    ).toEqual(['staff.view']);
  });

  it('super admins can do everything; platform staff only what their role allows', () => {
    const superAdmin = { isPlatformStaff: true, isSuperAdmin: true };
    expect(hasPlatformPermission(superAdmin, 'roles.delete')).toBe(true);
    const staff = { isPlatformStaff: true, platformPermissions: SUPPORT };
    expect(hasPlatformPermission(staff, 'roles.view')).toBe(false);
    expect(hasPlatformPermission(staff, 'tenants.status')).toBe(true);
    // suspended staff / organization users: no platform console at all
    expect(hasPlatformPermission({ isPlatformStaff: false }, 'tenants.view')).toBe(false);
  });

  it('shows platform menu items by role and blocks routes without the permission', () => {
    const keys = (platformPermissions) => {
      const user = platformState(platformPermissions).auth.user;
      return NAVIGATION.flatMap((group) => filterNavigationByPermission(group.items, user)).map(
        (item) => item.key,
      );
    };
    expect(keys()).toEqual(
      expect.arrayContaining(['tenants', 'platform-staff', 'platform-roles', 'dash-tenants']),
    );
    const support = keys(SUPPORT);
    expect(support).toEqual(expect.arrayContaining(['tenants', 'dash-tenants']));
    expect(support).not.toContain('platform-staff');
    expect(support).not.toContain('platform-roles');
    // limited platform staff don't get the hospital pages either
    expect(support).not.toContain('patients');

    renderAs(
      <PermissionRoute platformOnly platformPermission="roles.view">
        <p>Roles console</p>
      </PermissionRoute>,
      SUPPORT,
    );
    expect(screen.queryByText('Roles console')).not.toBeInTheDocument();
  });

  it('maps the API session (isPlatformStaff, platformRole, platformPermissions) onto the app user', () => {
    const session = (user) =>
      toAppUser({
        state: 'active',
        user: { id: 'u-1', email: 'support@flowehr.test', fullName: 'Sofia Support', ...user },
      });
    expect(
      session({
        isSuperAdmin: false,
        isPlatformStaff: true,
        platformRole: { id: 'PR-1004', name: 'Support Agent' },
        platformPermissions: SUPPORT,
      }),
    ).toMatchObject({
      isSuperAdmin: false,
      isPlatformStaff: true,
      platformRole: { name: 'Support Agent' },
      platformPermissions: SUPPORT,
      permissions: [],
      role: null,
    });
    // a super admin is unrestricted (null), whatever list the API sends
    expect(
      session({
        isSuperAdmin: true,
        isPlatformStaff: true,
        platformRole: { id: 'PR-1001', name: 'Super Admin' },
        platformPermissions: ALL_PLATFORM_PERMISSIONS,
      }),
    ).toMatchObject({ isPlatformStaff: true, platformPermissions: null });
    // suspended platform staff: signed in, but no platform console
    expect(
      session({
        isSuperAdmin: false,
        isPlatformStaff: false,
        platformRole: null,
        platformPermissions: [],
      }),
    ).toMatchObject({ isPlatformStaff: false, platformRole: null });
  });
});

describe('Platform roles', () => {
  beforeEach(reset);

  it('lists roles; the built-in Super Admin role cannot be deactivated or deleted', async () => {
    renderAs(<PlatformRolesPage />);
    expect((await screen.findAllByText('Onboarding Specialist'))[0]).toBeInTheDocument();
    expect(screen.getAllByText('Super Admin')[0]).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Super Admin' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Deactivate Super Admin' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Delete Auditor' })[0]).toBeInTheDocument();
  });

  it('deactivates a role', async () => {
    const { user } = renderAs(<PlatformRolesPage />);
    await user.click((await screen.findAllByRole('button', { name: 'Deactivate Auditor' }))[0]);
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate role' }));
    await waitFor(() =>
      expect(db.platformRoles.find((role) => role.name === 'Auditor').status).toBe('inactive'),
    );
  });

  it('creates a role from the permission matrix', async () => {
    const { user } = renderAs(<PlatformRoleFormPage />, undefined, {
      route: '/roles/new',
      path: '/roles/new',
    });
    await user.type(screen.getByLabelText(/^Role name/), 'Tenant Reviewer');
    await user.click(screen.getByRole('button', { name: 'Create role' }));
    expect(await screen.findByText('Give the role at least one permission')).toBeInTheDocument();

    // Create on its own also ticks View
    await user.click(screen.getByLabelText('Tenants: Create'));
    expect(screen.getByLabelText('Tenants: View')).toBeChecked();
    await user.click(screen.getByLabelText('Tenant dashboard: View'));
    await user.click(screen.getByRole('button', { name: 'Create role' }));

    await waitFor(() =>
      expect(db.platformRoles.find((role) => role.name === 'Tenant Reviewer')).toMatchObject({
        status: 'active',
        permissions: ['dashboard.view', 'tenants.view', 'tenants.create'],
      }),
    );
  });

  it('shows the Super Admin role read-only', async () => {
    renderAs(<PlatformRoleFormPage />, undefined, { route: '/roles/PR-1001', path: '/roles/:id' });
    expect(await screen.findByText(/Super Admin is built in/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(screen.getByText(`${ALL_PLATFORM_PERMISSIONS.length}`)).toBeInTheDocument();
  });

  it('the API refuses to delete a role that staff still hold, and deletes an unused one', async () => {
    renderWithProviders(<div />);
    await expect(platformService.removeRole('PR-1004')).rejects.toMatchObject({ status: 409 });
    const created = await platformService.createRole({
      name: 'Temporary',
      permissions: ['tenants.edit'],
    });
    // View is added on the server too
    expect(created.data.permissions).toEqual(['tenants.view', 'tenants.edit']);
    await platformService.removeRole(created.data.id);
    expect(db.platformRoles.some((role) => role.name === 'Temporary')).toBe(false);
  });
});

describe('Platform staff', () => {
  beforeEach(reset);

  it('adds a staff member with an active role', async () => {
    const { user } = renderAs(<PlatformStaffPage />);
    expect((await screen.findAllByText('Hannah Brooks'))[0]).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add staff member' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add staff member' });

    const roleSelect = within(dialog).getByLabelText(/^Role/);
    await waitFor(() =>
      expect(within(roleSelect).getByRole('option', { name: 'Support Agent' })).toBeInTheDocument(),
    );
    // inactive roles can't be given out
    expect(
      within(roleSelect).queryByRole('option', { name: /Billing Analyst/ }),
    ).not.toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/^Full name/), 'Lena Fischer');
    await user.type(within(dialog).getByLabelText(/^Work email/), 'lena.fischer@flowehr.test');
    await user.selectOptions(roleSelect, 'PR-1004');
    expect(within(dialog).getByText('Support Agent can:')).toBeInTheDocument();
    await user.type(
      within(dialog).getByLabelText(/^Temporary password/),
      'Copper-Harbor-Window-77',
    );
    await user.type(within(dialog).getByLabelText(/^Confirm password/), 'Copper-Harbor-Window-77');
    await user.click(within(dialog).getByRole('button', { name: 'Add staff member' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(db.platformStaff.find((member) => member.name === 'Lena Fischer')).toMatchObject({
      email: 'lena.fischer@flowehr.test',
      roleId: 'PR-1004',
      status: 'active',
    });
  });

  it('uploads a staff photo on save and sends imageId only when the photo changed', async () => {
    const png = new File([new Uint8Array(64).fill(7)], 'sofia.png', { type: 'image/png' });
    const sofia = () => db.platformStaff.find((member) => member.name === 'Sofia Support');
    db.files.splice(0, db.files.length);
    const { user } = renderAs(<PlatformStaffPage />);

    await user.click((await screen.findAllByRole('button', { name: 'Edit Sofia Support' }))[0]);
    let dialog = await screen.findByRole('dialog', { name: 'Edit staff member' });
    await user.upload(within(dialog).getByLabelText('Photo'), png);
    expect(db.files).toHaveLength(0); // nothing is uploaded before saving
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(sofia().imageId).toBeTruthy());
    expect(db.files.map((file) => file.id)).toEqual([sofia().imageId]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // the list shows the photo
    await waitFor(() =>
      expect(screen.getAllByRole('img', { name: 'Sofia Support' })[0]).toHaveAttribute(
        'src',
        expect.stringContaining(`/files/public/${sofia().imageId}`),
      ),
    );

    // editing something else leaves the photo as it is
    const imageId = sofia().imageId;
    await user.click(screen.getAllByRole('button', { name: 'Edit Sofia Support' })[0]);
    dialog = await screen.findByRole('dialog', { name: 'Edit staff member' });
    const title = within(dialog).getByLabelText(/^Job title/);
    await user.clear(title);
    await user.type(title, 'Support lead');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(sofia().title).toBe('Support lead'));
    expect(sofia().imageId).toBe(imageId);
    expect(db.files).toHaveLength(1);
  });

  it('deactivates a staff member; the owner cannot be deactivated or deleted', async () => {
    const { user } = renderAs(<PlatformStaffPage />);
    expect((await screen.findAllByText('Ravi Kapoor'))[0]).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete Morgan Demo-Superadmin' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Deactivate Ravi Kapoor' })[0]);
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() =>
      expect(db.platformStaff.find((member) => member.name === 'Ravi Kapoor').status).toBe(
        'inactive',
      ),
    );
  });

  it('hides add / edit / status / delete without those permissions', async () => {
    renderAs(<PlatformStaffPage />, ['staff.view']);
    expect((await screen.findAllByText('Hannah Brooks'))[0]).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add staff member' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Hannah Brooks' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Deactivate Hannah Brooks' }),
    ).not.toBeInTheDocument();
  });
});

describe('Tenants by platform role', () => {
  it('onboarding can create tenants but not suspend them; support the other way round', async () => {
    const onboarding = renderAs(<TenantsPage />, ONBOARDING);
    expect((await screen.findAllByText('Harbor Spine & Sports'))[0]).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New Tenant' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Suspend Harbor Spine & Sports' }),
    ).not.toBeInTheDocument();
    onboarding.unmount();

    renderAs(<TenantsPage />, SUPPORT);
    expect((await screen.findAllByText('Harbor Spine & Sports'))[0]).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New Tenant' })).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Suspend Harbor Spine & Sports' })[0],
    ).toBeInTheDocument();
  });
});

describe('Tenant dashboard', () => {
  it('shows tenant KPIs, status and tenants that need attention', async () => {
    renderAs(<TenantDashboardPage />);
    const metrics = await screen.findByRole('region', { name: 'Tenant metrics' });
    expect(within(metrics).getByText(String(db.tenants.length))).toBeInTheDocument();
    expect(screen.getByRole('figure', { name: 'Tenants by status' })).toBeInTheDocument();
    const attention = screen.getByRole('list', { name: 'Tenants needing attention' });
    expect(within(attention).getByText('Sunrise Wellness Group')).toBeInTheDocument();
    expect(within(attention).getByText(/Suspended/)).toBeInTheDocument();
  });
});

describe('Platform sign-in', () => {
  beforeEach(reset);

  /** Password + code, like the API: returns the active session's user. */
  const signIn = async () => {
    await authService.login({ email: 'support@flowehr.test', password: MOCK_PASSWORD });
    const response = await authService.verifyMfa({ code: '123456' });
    return response.data.user;
  };

  it('suspended staff, or staff whose role is inactive, sign in without platform access', async () => {
    renderWithProviders(<div />);
    expect(await signIn()).toMatchObject({
      isPlatformStaff: true,
      platformRole: { name: 'Support Agent' },
      platformPermissions: expect.arrayContaining(SUPPORT),
    });

    db.platformStaff.find((member) => member.email === 'support@flowehr.test').status = 'inactive';
    expect(await signIn()).toMatchObject({ isPlatformStaff: false, platformPermissions: [] });

    reset();
    db.platformRoles.find((role) => role.name === 'Support Agent').status = 'inactive';
    expect(await signIn()).toMatchObject({ isPlatformStaff: false, platformRole: null });
  });
});

describe('Extra permissions for a staff member', () => {
  beforeEach(reset);

  it('grants permissions on top of the role from the edit form', async () => {
    const { user } = renderAs(<PlatformStaffPage />);
    // Elena already has two extras on top of Support Agent
    expect((await screen.findAllByText('+2 extra'))[0]).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Edit Sofia Support' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Edit staff member' });
    await user.click(
      await within(dialog).findByRole('button', { name: 'Grant extra permissions' }),
    );

    // the role's own permissions are ticked and locked
    const fromRole = within(dialog).getByLabelText('Tenants: View (from role)');
    expect(fromRole).toBeChecked();
    expect(fromRole).toBeDisabled();

    // Create on its own also brings View along
    await user.click(within(dialog).getByLabelText('Platform staff: Create'));
    expect(within(dialog).getByLabelText('Platform staff: View')).toBeChecked();
    expect(within(dialog).getByText('Support Agent can, plus 2 extra:')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(
      db.platformStaff.find((member) => member.email === 'support@flowehr.test').extraPermissions,
    ).toEqual(['staff.view', 'staff.create']);
    // what they get at sign-in: role + extras
    expect(findPlatformAccess('support@flowehr.test').permissions).toEqual(
      expect.arrayContaining([...SUPPORT, 'staff.view', 'staff.create']),
    );
  });

  it('the API keeps only real extras (not what the role already gives)', async () => {
    renderWithProviders(<div />);
    const member = db.platformStaff.find((item) => item.email === 'support@flowehr.test');
    const response = await platformService.updateStaff(member.id, {
      extraPermissions: ['tenants.view', 'roles.edit'],
    });
    expect(response.data.extraPermissions).toEqual(['roles.view', 'roles.edit']);
    expect(response.data.permissions).toEqual(expect.arrayContaining(['roles.edit', ...SUPPORT]));
    await expect(
      platformService.updateStaff(member.id, { extraPermissions: ['made.up'] }),
    ).rejects.toMatchObject({
      status: 400,
      fieldErrors: { extraPermissions: expect.any(String) },
    });
  });
});

describe('Platform staff phone', () => {
  beforeEach(reset);

  it('changes a phone to another country (country id + digits) and clears it', async () => {
    const sofia = () => db.platformStaff.find((member) => member.name === 'Sofia Support');
    const { user } = renderAs(<PlatformStaffPage />);
    await user.click((await screen.findAllByRole('button', { name: 'Edit Sofia Support' }))[0]);
    let dialog = await screen.findByRole('dialog', { name: 'Edit staff member' });
    // the old "+1 555 010 0004" is read as a US number
    expect(within(dialog).getByLabelText(/^Phone$/)).toHaveValue('5550100004');

    const code = within(dialog).getByRole('combobox', { name: 'Phone country code' });
    await user.clear(code);
    await user.type(code, 'India');
    await user.click(await within(dialog).findByRole('option', { name: /India/ }));
    const phone = within(dialog).getByLabelText(/^Phone$/);
    await user.clear(phone);
    await user.type(phone, '98765 43210');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sofia()).toMatchObject({ phone: '9876543210', phoneCountryId: 101 });

    await user.click(screen.getAllByRole('button', { name: 'Edit Sofia Support' })[0]);
    dialog = await screen.findByRole('dialog', { name: 'Edit staff member' });
    expect(within(dialog).getByRole('combobox', { name: 'Phone country code' })).toHaveValue(
      'IN +91',
    );
    await user.clear(within(dialog).getByLabelText(/^Phone$/));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sofia().phone).toBe('');
  });
});
