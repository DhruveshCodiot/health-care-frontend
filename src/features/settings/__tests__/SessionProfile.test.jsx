import { describe, expect, it, vi } from 'vitest';
import { ROLES } from '@/constants/roles';
import { authService } from '@/features/auth/authService';
import { db } from '@/mocks/db';
import { createAuthState, renderWithProviders, screen, waitFor } from '@/test/testUtils';
import SessionProfile from '../components/SessionProfile';
import { toSessionProfile } from '../settingsUtils';

describe('toSessionProfile', () => {
  it('describes an organization member from the session', () => {
    const profile = toSessionProfile(
      { fullName: 'Hannah Brooks', email: 'hannah@riverbend.test' },
      {
        code: 'riverbend',
        name: 'Riverbend PT',
        roleCodes: ['clinic_manager'],
        branchAccess: { mode: 'selected', clinicIds: ['c1', 'c2'] },
        credentialType: 'PT',
      },
    );
    expect(profile).toMatchObject({
      name: 'Hannah Brooks',
      email: 'hannah@riverbend.test',
      roleLabel: 'Clinic manager',
      organizationName: 'Riverbend PT',
      workspace: '/riverbend',
      clinicsLabel: '2 clinics',
      credentialLabel: 'PT - Physical Therapist',
      isPlatform: false,
    });
  });

  it('describes platform staff and organization admins', () => {
    expect(
      toSessionProfile({
        fullName: 'Sam Ops',
        isPlatformStaff: true,
        platformRole: { id: 'r1', name: 'Support Agent' },
      }),
    ).toMatchObject({
      roleLabel: 'Support Agent',
      organizationName: 'Platform team',
      isPlatform: true,
    });
    expect(
      toSessionProfile(
        { fullName: 'Owner' },
        {
          name: 'X',
          roleCodes: [],
          isOrgAdmin: true,
          branchAccess: { mode: 'all', clinicIds: [] },
        },
      ),
    ).toMatchObject({ roleLabel: 'Organization admin', clinicsLabel: 'All clinics' });
  });
});

describe('SessionProfile', () => {
  const organization = {
    id: 'o1',
    code: 'riverbend',
    name: 'Riverbend PT',
    roleCodes: ['doctor'],
    isOrgAdmin: false,
    permissions: [],
    branchAccess: { mode: 'all', clinicIds: [] },
    credentialType: 'none',
  };
  const sessionUser = { id: 'u1', email: 'shyam@riverbend.test', fullName: 'Dr Shyam' };
  const auth = {
    user: { ...sessionUser, role: 'doctor', imageId: null, avatar: null },
    organization,
  };

  it('shows the signed-in user: name editable, the rest read-only', () => {
    renderWithProviders(<SessionProfile />, { preloadedState: { auth } });
    expect(screen.getByLabelText(/^full name/i)).toHaveValue('Dr Shyam');
    expect(screen.getByLabelText(/^full name/i)).toBeEnabled();
    expect(screen.getByLabelText('Email')).toHaveValue('shyam@riverbend.test');
    expect(screen.getByLabelText('Email')).toBeDisabled();
    expect(screen.getByLabelText('Role')).toHaveValue('Doctor');
    expect(screen.getByLabelText('Organization')).toHaveValue('Riverbend PT');
    expect(screen.getByLabelText('Clinics')).toHaveValue('All clinics');
    expect(screen.getByRole('button', { name: /save profile/i })).toBeDisabled();
  });

  it('lets any role change their own name and photo (PATCH /auth/profile)', async () => {
    createAuthState(ROLES.DOCTOR);
    const patch = vi.spyOn(authService, 'updateProfile').mockImplementation(async (payload) => ({
      data: {
        state: 'active',
        user: {
          ...sessionUser,
          fullName: payload.fullName,
          imageId: payload.imageId,
          isSuperAdmin: false,
          roles: ['doctor'],
          permissions: [],
        },
        organization,
        organizations: [],
      },
    }));
    const photo = new File([new Uint8Array(64).fill(7)], 'me.png', { type: 'image/png' });
    const { user, store } = renderWithProviders(<SessionProfile />, {
      role: ROLES.DOCTOR,
      preloadedState: { auth },
    });

    const name = screen.getByLabelText(/^full name/i);
    await user.clear(name);
    await user.type(name, 'Dr Shyam Patel');
    await user.upload(screen.getByLabelText('Profile photo'), photo);
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    const uploaded = db.files.at(-1);
    expect(uploaded).toMatchObject({ folder: 'user-avatars', fileName: 'me.png' });
    expect(patch).toHaveBeenCalledWith({ fullName: 'Dr Shyam Patel', imageId: uploaded.id });
    await waitFor(() =>
      expect(store.getState().auth.user).toMatchObject({
        fullName: 'Dr Shyam Patel',
        imageId: uploaded.id,
        avatar: expect.stringContaining(`/files/public/${uploaded.id}`),
      }),
    );
    patch.mockRestore();
  });
});
