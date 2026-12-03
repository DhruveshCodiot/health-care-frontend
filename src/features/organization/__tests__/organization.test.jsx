import { beforeEach, describe, expect, it } from 'vitest';
import { hasOrgPermission } from '@/constants/orgPermissions';
import { db } from '@/mocks/db';
import '@/mocks/data/tenants';
import { NAVIGATION } from '@/routes/navigationConfig';
import { filterNavigationByPermission } from '@/utils/permissions';
import { createAuthState, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { toUserPayload } from '../organizationHelpers';
import { organizationService } from '../organizationService';
import OrgClinicsPage from '../pages/OrgClinicsPage';
import OrgRoleFormPage from '../pages/OrgRoleFormPage';
import OrgRolesPage from '../pages/OrgRolesPage';
import OrgUsersPage from '../pages/OrgUsersPage';

const ORG = db.tenants.find((org) => org.code === 'riverbend');
const of = (rows) => rows.filter((row) => row.organizationId === ORG.id);
const clone = (rows) => JSON.parse(JSON.stringify(rows));
const SNAPSHOT = {
  roles: clone(db.tenantRoles),
  clinics: clone(db.tenantClinics),
  members: clone(db.tenantMembers),
  org: clone(ORG),
};

beforeEach(() => {
  db.tenantRoles.splice(0, db.tenantRoles.length, ...clone(SNAPSHOT.roles));
  db.tenantClinics.splice(0, db.tenantClinics.length, ...clone(SNAPSHOT.clinics));
  db.tenantMembers.splice(0, db.tenantMembers.length, ...clone(SNAPSHOT.members));
  Object.assign(ORG, clone(SNAPSHOT.org));
});

const doctor = () => of(db.tenantRoles).find((role) => role.code === 'doctor');

describe('organization administration access', () => {
  it('shows Roles, Clinics and Users to organization admins, never to platform users', () => {
    const { user } = createAuthState();
    const keys = (who) =>
      filterNavigationByPermission(
        NAVIGATION.find((section) => section.section === 'Administration').items,
        who,
      ).map((item) => item.key);
    expect(keys(user)).toEqual(expect.arrayContaining(['org-roles', 'org-clinics', 'org-users']));
    const platform = { ...user, organizationName: null, isPlatformStaff: true, isSuperAdmin: true };
    expect(keys(platform)).not.toContain('org-roles');
    expect(
      hasOrgPermission({ organizationName: 'X', orgPermissions: ['roles.read'] }, 'roles.read'),
    ).toBe(true);
    expect(hasOrgPermission({ organizationName: 'X', orgPermissions: [] }, 'roles.manage')).toBe(
      false,
    );
  });

  it('drops extras the role already gives and sends only what changed on edit', () => {
    const values = {
      name: ' Ana Lee ',
      email: 'ANA@x.test',
      password: 'p',
      roleId: 'r1',
      credentialType: 'PT',
      extraPermissions: ['exports.run', 'schedule.read'],
      allClinics: false,
      clinicIds: ['c1', 'c2'],
    };
    expect(toUserPayload(values, ['schedule.read'])).toEqual({
      fullName: 'Ana Lee',
      email: 'ana@x.test',
      temporaryPassword: 'p',
      roleIds: ['r1'],
      extraPermissions: ['exports.run'],
      branchAccess: { mode: 'selected', clinicIds: ['c1', 'c2'] },
      credentialType: 'PT',
    });
    const editing = {
      name: 'Ana Lee',
      roleId: 'r1',
      extraPermissions: ['exports.run'],
      allClinics: false,
      clinicIds: ['c1'],
    };
    expect(toUserPayload(values, ['schedule.read'], editing)).toEqual({
      branchAccess: { mode: 'selected', clinicIds: ['c1', 'c2'] },
    });
    expect(toUserPayload({ ...values, name: 'Ana Maria Lee' }, ['schedule.read'], editing)).toEqual(
      {
        fullName: 'Ana Maria Lee',
        branchAccess: { mode: 'selected', clinicIds: ['c1', 'c2'] },
      },
    );
  });
});

describe('OrgRolesPage', () => {
  it('lists the default roles with their default permissions and offers a new role', async () => {
    renderWithProviders(<OrgRolesPage />);
    const defaults = await screen.findByRole('region', { name: /default roles/i });
    expect(within(defaults).getByText('Owner')).toBeInTheDocument();
    expect(within(defaults).getByText('Clinic Manager')).toBeInTheDocument();
    expect(within(defaults).getByText('Doctor')).toBeInTheDocument();
    expect(within(defaults).getByRole('link', { name: 'View Owner' })).toBeInTheDocument();
    expect(within(defaults).getByRole('link', { name: 'Edit Doctor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete doctor/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add new role/i })).toBeInTheDocument();
  });

  it('creates a role with the chosen permissions', async () => {
    const { user } = renderWithProviders(<OrgRoleFormPage />, { route: '/admin/roles/new' });
    await user.type(await screen.findByLabelText(/role name/i), 'Front Desk');
    await user.click(screen.getByRole('checkbox', { name: 'View the schedule' }));
    await user.click(screen.getByRole('checkbox', { name: 'All Patients permissions' }));
    await user.click(screen.getByRole('button', { name: /create role/i }));
    await waitFor(() =>
      expect(of(db.tenantRoles).find((role) => role.name === 'Front Desk')).toMatchObject({
        isDefault: false,
        permissions: expect.arrayContaining(['schedule.read', 'patients.demographics.read']),
      }),
    );
  });

  it("keeps default roles (409) and the Owner's permissions (403)", async () => {
    createAuthState(); // signs the mock API session in
    const owner = of(db.tenantRoles).find((role) => role.code === 'owner');
    await expect(organizationService.removeRole(doctor().id)).rejects.toMatchObject({
      status: 409,
      code: 'default_role',
    });
    await expect(organizationService.updateRole(owner.id, { name: 'Boss' })).rejects.toMatchObject({
      status: 403,
      code: 'role_locked',
    });
  });
});

describe('OrgClinicsPage', () => {
  it('lists clinics, edits one and switches another inactive', async () => {
    const { user } = renderWithProviders(<OrgClinicsPage />);
    const clinics = of(db.tenantClinics);
    const branch = clinics.find((clinic) => !clinic.primary);
    expect(await screen.findByText(branch.name)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: `Deactivate ${clinics[0].name}` }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Edit ${branch.name}` }));
    const dialog = await screen.findByRole('dialog');
    const city = within(dialog).getByLabelText(/city/i);
    await user.clear(city);
    await user.type(city, 'Salem');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() =>
      expect(db.tenantClinics.find((c) => c.id === branch.id).profile.address.city).toBe('Salem'),
    );

    await user.click(await screen.findByRole('button', { name: `Deactivate ${branch.name}` }));
    await user.click(await screen.findByRole('button', { name: 'Deactivate clinic' }));
    await waitFor(() =>
      expect(db.tenantClinics.find((c) => c.id === branch.id).status).toBe('inactive'),
    );
    expect(
      await screen.findByRole('button', { name: `Activate ${branch.name}` }),
    ).toBeInTheDocument();
  });
});

describe('OrgUsersPage', () => {
  it('adds a user: blank clinics by default, role defaults locked, extras and clinics saved', async () => {
    const { user } = renderWithProviders(<OrgUsersPage />);
    await user.click(await screen.findByRole('button', { name: /add user/i }));
    const dialog = await screen.findByRole('dialog');
    const form = within(dialog);

    await user.type(form.getByLabelText(/full name/i), 'Hannah Brooks');
    await user.type(form.getByLabelText(/work email/i), 'hannah@riverbend.test');
    expect(form.getByText('No clinic selected')).toBeInTheDocument();
    expect(form.getByText(/select a role to see its default permissions/i)).toBeInTheDocument();

    await waitFor(() => expect(form.getByRole('option', { name: /doctor/i })).toBeInTheDocument());
    await user.selectOptions(form.getByLabelText(/^role/i), doctor().id);
    // A default of the Doctor role is ticked and locked; an extra can be added on top.
    expect(form.getByRole('checkbox', { name: 'Write clinical notes' })).toBeChecked();
    expect(form.getByRole('checkbox', { name: 'Write clinical notes' })).toBeDisabled();
    await user.click(form.getByRole('checkbox', { name: 'Run data exports' }));

    await user.type(form.getByLabelText(/^temporary password/i), 'Quartz-Meadow-7419!');
    await user.type(form.getByLabelText(/confirm password/i), 'Quartz-Meadow-7419!');

    // No clinic picked yet: the form asks for one.
    await user.click(form.getByRole('button', { name: /^add user$/i }));
    expect(await form.findByText('Select at least one clinic')).toBeInTheDocument();

    const [first, second] = of(db.tenantClinics);
    await user.click(form.getByRole('checkbox', { name: first.name }));
    await user.click(form.getByRole('checkbox', { name: second.name }));
    await user.click(form.getByRole('button', { name: /^add user$/i }));

    await waitFor(() =>
      expect(db.tenantMembers.find((m) => m.email === 'hannah@riverbend.test')).toMatchObject({
        fullName: 'Hannah Brooks',
        roles: [expect.objectContaining({ code: 'doctor' })],
        extraPermissions: ['exports.run'],
        branchAccess: { mode: 'selected', clinicIds: [first.id, second.id] },
      }),
    );
  });

  it('deactivates a user after confirmation (POST /suspend)', async () => {
    const { user } = renderWithProviders(<OrgUsersPage />);
    const target = of(db.tenantMembers)
      .filter((member) => member.status === 'active' && !member.isOrgAdmin)
      .sort((a, b) => a.fullName.localeCompare(b.fullName))[0];
    await user.type(await screen.findByRole('searchbox'), target.email);
    const row = (await screen.findByText(target.email)).closest('tr');
    await user.click(within(row).getByRole('button', { name: `Deactivate ${target.fullName}` }));
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }));
    await waitFor(() =>
      expect(db.tenantMembers.find((m) => m.membershipId === target.membershipId).status).toBe(
        'suspended',
      ),
    );
  });
});
