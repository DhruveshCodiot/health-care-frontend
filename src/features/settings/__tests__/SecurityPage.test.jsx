import { describe, expect, it } from 'vitest';
import { seedAuthSession } from '@/mocks/auth/authMock';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import SecurityPage from '../pages/SecurityPage';

const ROUTE = '/settings/security';

const fillPasswordForm = async (user, { current, next, confirm }) => {
  await user.type(screen.getByLabelText(/^current password/i), current);
  await user.type(screen.getByLabelText(/^new password/i), next);
  await user.type(screen.getByLabelText(/^confirm new password/i), confirm);
  await user.click(screen.getByRole('button', { name: /update password/i }));
};

describe('SecurityPage', () => {
  it('requires the confirmation to match the new password', async () => {
    const { user } = renderWithProviders(<SecurityPage />, { route: ROUTE });

    await fillPasswordForm(user, {
      current: 'Password@123',
      next: 'NewSecure#2026',
      confirm: 'NewSecure#2025',
    });

    expect(await screen.findByText('Passwords must match')).toBeInTheDocument();
  }, 20_000);

  it('shows the API field error when the current password is wrong', async () => {
    const { user, store } = renderWithProviders(<SecurityPage />, { route: ROUTE });

    await fillPasswordForm(user, {
      current: 'WrongPass@1',
      next: 'NewSecure#2026',
      confirm: 'NewSecure#2026',
    });

    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument();
    expect(screen.getByLabelText(/^current password/i)).toHaveAttribute('aria-invalid', 'true');
    expect(store.getState().notifications.toasts).toHaveLength(0);
  }, 20_000);

  it('shows a strength meter for the new password', async () => {
    const { user } = renderWithProviders(<SecurityPage />, { route: ROUTE });

    await user.type(screen.getByLabelText(/^new password/i), 'abcDEF');
    expect(screen.getByText(/password strength: weak/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^new password/i), '12#xy');
    expect(screen.getByText(/password strength: strong/i)).toBeInTheDocument();
  });

  it('lists the devices the API recorded and signs out another one', async () => {
    seedAuthSession('owner@riverbend.test');
    const { user, store } = renderWithProviders(<SecurityPage />, { route: ROUTE });

    // This browser plus the user's other sessions, with the IP / user agent from the server.
    expect(await screen.findByText('This device')).toBeInTheDocument();
    expect(screen.getByText('Safari 18 on iOS')).toBeInTheDocument();
    expect(screen.getByText('Firefox 131 on macOS')).toBeInTheDocument();
    expect(screen.getByText(/^172\.20\.8\.117 · Active/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sign out Safari 18 on iOS' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out this device?' });
    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }));

    await waitFor(() =>
      expect(store.getState().notifications.toasts.map((toast) => toast.title)).toContain(
        'Session signed out',
      ),
    );
    expect(screen.queryByText('Safari 18 on iOS')).not.toBeInTheDocument();
    expect(store.getState().devices.items.map((device) => device.id)).not.toContain('sess-iphone');
  });

  it('signs out on every device', async () => {
    seedAuthSession('owner@riverbend.test');
    const { user, store } = renderWithProviders(<SecurityPage />, { route: ROUTE });

    await screen.findByText('This device');
    await user.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out on every device?' });
    await user.click(within(dialog).getByRole('button', { name: 'Sign out everywhere' }));

    await waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(false));
    expect(store.getState().auth.signedOutReason).toBe('signed_out_everywhere');
  });
});
