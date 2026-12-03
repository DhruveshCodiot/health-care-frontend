import { describe, expect, it } from 'vitest';
import { ROLES } from '@/constants/roles';
import { renderWithProviders, screen, waitFor } from '@/test/testUtils';
import ProfilePage from '../pages/ProfilePage';
import SettingsPage from '../pages/SettingsPage';

describe('ProfilePage', () => {
  it('saves the profile and updates the signed-in user in the store', async () => {
    const { user, store } = renderWithProviders(<ProfilePage />, { route: '/settings/profile' });

    const firstName = await screen.findByLabelText(/^first name/i);
    expect(firstName).toHaveValue('Alex');
    expect(screen.getByLabelText('Role')).toHaveValue('Administrator');
    expect(screen.getByLabelText('Role')).toBeDisabled();

    await user.clear(firstName);
    await user.type(firstName, 'Alexandra');
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => expect(store.getState().auth.user.firstName).toBe('Alexandra'));
    expect(store.getState().notifications.toasts.map((toast) => toast.title)).toContain(
      'Profile updated successfully',
    );
  }, 20_000);

  it('validates required fields before saving', async () => {
    const { user } = renderWithProviders(<ProfilePage />, { route: '/settings/profile' });

    const email = await screen.findByLabelText(/^email/i);
    await user.clear(email);
    await user.type(email, 'not-an-email');
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
  });
});

describe('SettingsPage', () => {
  it('is read-only for users without settings.write', async () => {
    renderWithProviders(<SettingsPage />, { route: '/settings', role: ROLES.DOCTOR });

    const hospitalName = await screen.findByLabelText(/^hospital name/i);
    expect(hospitalName).toBeDisabled();
    expect(screen.getByText(/view-only access/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save settings/i })).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Settings sections' })).toBeInTheDocument();
  });

  it('toggles the theme through the ui slice', async () => {
    const { user, store } = renderWithProviders(<SettingsPage />, { route: '/settings' });

    await user.click(screen.getByRole('radio', { name: /dark/i }));
    expect(store.getState().ui.theme).toBe('dark');
    await user.click(screen.getByRole('radio', { name: /light/i }));
    expect(store.getState().ui.theme).toBe('light');
  });
});
