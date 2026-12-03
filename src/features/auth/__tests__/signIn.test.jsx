import { screen, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { ROLES } from '@/constants/roles';
import { MOCK_PASSWORD, recoveryCodesFor } from '@/mocks/auth/authMock';
import AuthStepRoute from '@/routes/AuthStepRoute';
import ProtectedRoute from '@/routes/ProtectedRoute';
import { WORKSPACE_ROUTE } from '@/routes/workspace';
import WorkspaceRoute from '@/routes/WorkspaceRoute';
import { renderWithProviders } from '@/test/testUtils';
import LoginPage from '../pages/LoginPage';
import MfaSetupPage from '../pages/MfaSetupPage';
import MfaVerifyPage from '../pages/MfaVerifyPage';
import NoAccessPage from '../pages/NoAccessPage';
import SetPasswordPage from '../pages/SetPasswordPage';
import RecoveryCodesPage from '../pages/RecoveryCodesPage';
import SelectPracticePage from '../pages/SelectPracticePage';

const STEPS = [
  [ROUTES.SET_PASSWORD, SetPasswordPage],
  [ROUTES.MFA_SETUP, MfaSetupPage],
  [ROUTES.MFA_RECOVERY_CODES, RecoveryCodesPage],
  [ROUTES.MFA_VERIFY, MfaVerifyPage],
  [ROUTES.SELECT_PRACTICE, SelectPracticePage],
  [ROUTES.NO_ACCESS, NoAccessPage],
];

const CurrentPath = () => <p data-testid="current-path">{useLocation().pathname}</p>;

const App = ({ name }) => (
  <ProtectedRoute>
    <WorkspaceRoute>
      <h1>{name}</h1>
      <CurrentPath />
    </WorkspaceRoute>
  </ProtectedRoute>
);

const inWorkspace = (path) => `${WORKSPACE_ROUTE}${path}`;

/** The sign-in screens wired like the real router (guards route on session state). */
const renderSignIn = () =>
  renderWithProviders(
    <AuthStepRoute step={ROUTES.LOGIN}>
      <LoginPage />
    </AuthStepRoute>,
    {
      role: null,
      route: ROUTES.LOGIN,
      path: ROUTES.LOGIN,
      extraRoutes: [
        ...STEPS.map(([path, Page]) => ({
          path,
          element: (
            <AuthStepRoute step={path}>
              <Page />
            </AuthStepRoute>
          ),
        })),
        { path: inWorkspace(ROUTES.DASHBOARD), element: <App name="Overview dashboard" /> },
        { path: inWorkspace(ROUTES.DASHBOARD_TENANTS), element: <App name="Tenant dashboard" /> },
        { path: inWorkspace(ROUTES.DASHBOARD_DOCTOR), element: <App name="Doctor dashboard" /> },
        {
          path: inWorkspace(ROUTES.DASHBOARD_FRONT_DESK),
          element: <App name="Front desk dashboard" />,
        },
      ],
    },
  );

const signIn = async (user, email, password = MOCK_PASSWORD) => {
  await user.type(screen.getByLabelText(/email/i), email);
  await user.type(screen.getByLabelText(/^password/i), password);
  await user.click(screen.getByRole('button', { name: /sign in/i }));
};

const enterCode = async (user, code) => {
  await user.click(screen.getByLabelText('Digit 1 of 6'));
  await user.paste(code);
};

describe('Sign-in', () => {
  it('shows one generic message for bad credentials', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'owner@riverbend.test', 'wrong-password');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByLabelText(/^password/i)).toHaveValue('');
    expect(store.getState().auth.sessionState).toBeNull();
  });

  it('first sign-in: set up the authenticator, save recovery codes, enter the app', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'pt@riverbend.test');

    expect(
      await screen.findByRole('heading', { name: 'Set up two-step verification' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /qr code/i })).toHaveAttribute(
      'src',
      expect.stringMatching(/^data:image\/png/),
    );
    expect(screen.getByLabelText('Setup key')).toHaveTextContent('JBSW Y3DP EHPK 3PXP');

    await enterCode(user, '123456');

    expect(
      await screen.findByRole('heading', { name: 'Save your recovery codes' }),
    ).toBeInTheDocument();
    const codes = within(screen.getByRole('list', { name: 'Recovery codes' })).getAllByRole(
      'listitem',
    );
    expect(codes).toHaveLength(10);
    const continueButton = screen.getByRole('button', { name: /continue/i });
    expect(continueButton).toBeDisabled();

    await user.click(screen.getByLabelText(/saved these recovery codes/i));
    await user.click(continueButton);

    // PT maps to the clinician (doctor) role -> doctor dashboard, inside the practice's workspace.
    expect(await screen.findByRole('heading', { name: 'Doctor dashboard' })).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/riverbend/dashboards/doctor');
    expect(store.getState().auth).toMatchObject({ sessionState: 'active', recoveryCodes: null });
    expect(store.getState().auth.user).toMatchObject({
      role: ROLES.DOCTOR,
      organizationName: 'Riverbend Physical Therapy',
    });
  });

  it('rejects a wrong setup code and clears the input', async () => {
    const { user } = renderSignIn();
    await signIn(user, 'superadmin@flowehr.test');
    await screen.findByRole('img', { name: /qr code/i });
    await enterCode(user, '000000');
    expect(await screen.findByText(/incorrect code/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Digit 1 of 6')).toHaveValue('');
  });

  it('superadmin enters the app without a practice', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'superadmin@flowehr.test');
    await screen.findByRole('img', { name: /qr code/i });
    await enterCode(user, '123456');
    await user.click(await screen.findByLabelText(/saved these recovery codes/i));
    await user.click(screen.getByRole('button', { name: /continue/i }));

    expect(await screen.findByRole('heading', { name: 'Tenant dashboard' })).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/platform/dashboards/tenants');
    expect(store.getState().auth.user).toMatchObject({
      isSuperAdmin: true,
      role: ROLES.ADMIN,
      platformRole: { id: 'PR-1001', name: 'Super Admin' },
      // the built-in Super Admin role is unrestricted
      platformPermissions: null,
    });
    expect(store.getState().auth.organization).toBeNull();
  });

  it('returning user: verifies the code and lands on the role dashboard', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'frontdesk@riverbend.test');
    expect(
      await screen.findByRole('heading', { name: 'Two-step verification' }),
    ).toBeInTheDocument();

    await enterCode(user, '000000');
    expect(await screen.findByText(/incorrect code/i)).toBeInTheDocument();

    await enterCode(user, '123456');
    expect(
      await screen.findByRole('heading', { name: 'Front desk dashboard' }),
    ).toBeInTheDocument();
    expect(store.getState().auth.user.role).toBe(ROLES.RECEPTIONIST);
    expect(screen.getByTestId('current-path')).toHaveTextContent(
      '/riverbend/dashboards/front-desk',
    );
  });

  it('loads the signed-in devices (IP, browser) right after sign-in', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'frontdesk@riverbend.test');
    await screen.findByRole('heading', { name: 'Two-step verification' });
    expect(store.getState().devices.items).toEqual([]);

    await enterCode(user, '123456');
    await screen.findByRole('heading', { name: 'Front desk dashboard' });

    await vi.waitFor(() => expect(store.getState().devices.status).toBe('succeeded'));
    const devices = store.getState().devices.items;
    expect(devices.find((device) => device.current)).toMatchObject({
      ip: '127.0.0.1',
      current: true,
    });
    expect(devices.find((device) => device.id === 'sess-mac')).toMatchObject({
      browser: 'Firefox 131',
      os: 'macOS',
      deviceType: 'desktop',
    });
  });

  it('a temporary password must be replaced before MFA', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'newhire@riverbend.test');

    expect(
      await screen.findByRole('heading', { name: 'Choose your password' }),
    ).toBeInTheDocument();
    expect(store.getState().auth.sessionState).toBe('password_change_required');

    await user.type(screen.getByLabelText(/^new password/i), 'short');
    await user.type(screen.getByLabelText(/^confirm password/i), 'short');
    await user.click(screen.getByRole('button', { name: /set password/i }));
    expect(
      await screen.findByText('New password must be at least 12 characters'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^new password/i));
    await user.clear(screen.getByLabelText(/^confirm password/i));
    await user.type(screen.getByLabelText(/^new password/i), 'Harbour-Kestrel-2026');
    await user.type(screen.getByLabelText(/^confirm password/i), 'Harbour-Kestrel-2026');
    await user.click(screen.getByRole('button', { name: /set password/i }));

    // First sign-in, so the API moves the session on to MFA enrollment.
    expect(
      await screen.findByRole('heading', { name: 'Set up two-step verification' }),
    ).toBeInTheDocument();
    expect(store.getState().auth.sessionState).toBe('mfa_enrollment');
  });

  it('ends the attempt after five wrong codes', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'owner@riverbend.test');
    await screen.findByRole('heading', { name: 'Two-step verification' });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await enterCode(user, '000000');
      await screen.findByText(/incorrect code/i);
    }
    // The next call finds the session gone -> unauthenticated -> back to sign-in.
    await enterCode(user, '123456');
    expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeInTheDocument();
    expect(screen.getByText(/you have been signed out/i)).toBeInTheDocument();
    expect(store.getState().auth.sessionState).toBeNull();
  });

  it('signs in with a single-use recovery code', async () => {
    const [firstCode] = recoveryCodesFor({ id: 'u-owner' });
    const { user, store } = renderSignIn();
    await signIn(user, 'owner@riverbend.test');
    await user.click(await screen.findByRole('button', { name: /use a recovery code/i }));
    await user.type(screen.getByLabelText(/recovery code/i), firstCode.toLowerCase());
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    expect(await screen.findByRole('heading', { name: 'Overview dashboard' })).toBeInTheDocument();
    expect(store.getState().auth.recoveryCodesRemaining).toBe(9);
  });

  it('asks a multi-practice user to choose a practice', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'floater@example.test');
    await screen.findByRole('heading', { name: 'Two-step verification' });
    await enterCode(user, '123456');

    expect(await screen.findByRole('heading', { name: 'Choose a practice' })).toBeInTheDocument();
    await user.click(screen.getByText('Northgate Rehab'));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('heading', { name: 'Doctor dashboard' })).toBeInTheDocument();
    expect(store.getState().auth.organization.name).toBe('Northgate Rehab');
  });

  it('shows no-access for an account without an active practice', async () => {
    const { user } = renderSignIn();
    await signIn(user, 'suspended@riverbend.test');
    await screen.findByRole('heading', { name: 'Two-step verification' });
    await enterCode(user, '123456');

    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeInTheDocument();
  });

  it('"Back to sign in" ends the half-finished session', async () => {
    const { user, store } = renderSignIn();
    await signIn(user, 'owner@riverbend.test');
    await user.click(await screen.findByRole('button', { name: /back to sign in/i }));
    expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeInTheDocument();
    expect(store.getState().auth.sessionState).toBeNull();
  });

  it('never stores session data in browser storage', async () => {
    const { user } = renderSignIn();
    await signIn(user, 'frontdesk@riverbend.test');
    await screen.findByRole('heading', { name: 'Two-step verification' });
    await enterCode(user, '123456');
    await screen.findByRole('heading', { name: 'Front desk dashboard' });

    const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(stored).not.toMatch(/csrf|session|token/i);
  });
});
