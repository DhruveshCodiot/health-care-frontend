import { screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { MESSAGES } from '@/constants/messages';
import { MOCK_RESET_TOKEN, seedAuthSession } from '@/mocks/auth/authMock';
import { renderWithProviders } from '@/test/testUtils';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';

const NEW_PASSWORD = 'Harbour-Kestrel-2026';

const LoginStub = () => {
  const { pathname, hash } = useLocation();
  return (
    <h1>
      Login screen {pathname}
      {hash}
    </h1>
  );
};

const renderReset = (route, options = {}) =>
  renderWithProviders(<ResetPasswordPage />, {
    role: null,
    route,
    path: ROUTES.RESET_PASSWORD,
    extraRoutes: [{ path: ROUTES.LOGIN, element: <LoginStub /> }],
    ...options,
  });

const fillNewPassword = async (user, password, confirm = password) => {
  await user.type(screen.getByLabelText(/^new password/i), password);
  await user.type(screen.getByLabelText(/^confirm password/i), confirm);
  await user.click(screen.getByRole('button', { name: /reset password/i }));
};

describe('Forgot password', () => {
  it('requests a reset link and gives the same answer for any email', async () => {
    const { user } = renderWithProviders(<ForgotPasswordPage />, {
      role: null,
      route: ROUTES.FORGOT_PASSWORD,
      path: ROUTES.FORGOT_PASSWORD,
    });

    await user.type(screen.getByLabelText(/email/i), 'nobody@example.test');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getByText('nobody@example.test')).toBeInTheDocument();
    expect(screen.getByText(/expires in 30 minutes/i)).toBeInTheDocument();
  });

  it('checks the email before calling the API', async () => {
    const { user } = renderWithProviders(<ForgotPasswordPage />, {
      role: null,
      route: ROUTES.FORGOT_PASSWORD,
      path: ROUTES.FORGOT_PASSWORD,
    });
    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
  });
});

describe('Reset password', () => {
  it('rejects a link without a well-formed token', () => {
    renderReset(`${ROUTES.RESET_PASSWORD}#token=too-short`);
    expect(screen.getByRole('heading', { name: 'Invalid reset link' })).toBeInTheDocument();
  });

  it('sets a new password from the emailed #token= link, then goes to sign-in', async () => {
    const { user, store } = renderReset(`${ROUTES.RESET_PASSWORD}#token=${MOCK_RESET_TOKEN}`);

    expect(screen.getByRole('heading', { name: 'Set a new password' })).toBeInTheDocument();
    await fillNewPassword(user, NEW_PASSWORD);

    expect(await screen.findByRole('heading', { name: /login screen/i })).toHaveTextContent(
      `Login screen ${ROUTES.LOGIN}`,
    );
    expect(store.getState().notifications.toasts.map((toast) => toast.title)).toContain(
      MESSAGES.RESET_PASSWORD_SUCCESS,
    );
  });

  it('applies the API password rules before sending', async () => {
    const { user } = renderReset(`${ROUTES.RESET_PASSWORD}#token=${MOCK_RESET_TOKEN}`);
    await fillNewPassword(user, 'Short-1');
    expect(
      await screen.findByText('New password must be at least 12 characters'),
    ).toBeInTheDocument();
  });

  it('shows the API error for an expired link', async () => {
    const expired = `expired${MOCK_RESET_TOKEN}`.slice(0, 43);
    const { user } = renderReset(`${ROUTES.RESET_PASSWORD}#token=${expired}`);
    await fillNewPassword(user, NEW_PASSWORD);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This reset link is invalid or has expired.',
    );
  });

  it('signs this browser out too when it was signed in (the reset ends every session)', async () => {
    seedAuthSession('owner@riverbend.test');
    const { user, store } = renderReset(`${ROUTES.RESET_PASSWORD}?token=${MOCK_RESET_TOKEN}`, {
      role: 'admin',
    });

    await fillNewPassword(user, NEW_PASSWORD);

    await screen.findByRole('heading', { name: /login screen/i });
    expect(store.getState().auth).toMatchObject({
      isAuthenticated: false,
      sessionState: null,
      signedOutReason: 'password_reset',
    });
  });
});
