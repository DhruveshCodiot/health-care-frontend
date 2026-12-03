import { Routes, Route, MemoryRouter, useLocation } from 'react-router-dom';
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createAppStore } from '@/app/store';
import { ENV } from '@/config/env';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';
import { ROLES } from '@/constants/roles';
import { MOCK_PASSWORD } from '@/mocks/auth/authMock';
import { server } from '@/mocks/server';
import PermissionRoute from '@/routes/PermissionRoute';
import ProtectedRoute from '@/routes/ProtectedRoute';
import AuthStepRoute from '@/routes/AuthStepRoute';
import { WORKSPACE_ROUTE } from '@/routes/workspace';
import WorkspaceRoute from '@/routes/WorkspaceRoute';
import { createAuthState, renderWithProviders } from '@/test/testUtils';
import LoginPage from '../pages/LoginPage';
import SignupPage from '../pages/SignupPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';

const Dashboard = () => <h1>Dashboard home</h1>;

const CurrentPath = () => <p data-testid="current-path">{useLocation().pathname}</p>;

/** App page wired like the real router: signed-in session + matching workspace. */
const WorkspacePage = ({ children }) => (
  <ProtectedRoute>
    <WorkspaceRoute>
      {children}
      <CurrentPath />
    </WorkspaceRoute>
  </ProtectedRoute>
);

describe('Login', () => {
  const renderLogin = () =>
    renderWithProviders(<LoginPage />, {
      role: null,
      route: ROUTES.LOGIN,
      path: ROUTES.LOGIN,
      extraRoutes: [{ path: ROUTES.DASHBOARD, element: <Dashboard /> }],
    });

  it('validates required fields', async () => {
    const { user } = renderLogin();
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });

  it('moves to the code step after a correct password (state mfa_pending)', async () => {
    const { user, store } = renderLogin();
    await user.type(screen.getByLabelText(/email/i), 'owner@riverbend.test');
    await user.type(screen.getByLabelText(/^password/i), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await vi.waitFor(() => expect(store.getState().auth.sessionState).toBe('mfa_pending'));
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });

  it('shows a generic message for wrong credentials', async () => {
    const { user } = renderLogin();
    await user.type(screen.getByLabelText(/email/i), 'owner@riverbend.test');
    await user.type(screen.getByLabelText(/^password/i), 'WrongPassword1!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('shows a friendly message with a support reference when the server fails', async () => {
    server.use(
      http.post(`${ENV.apiBaseUrl}/auth/login`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'internal_error',
              message: 'database connection refused',
              correlationId: 'ref-123',
            },
          },
          { status: 500 },
        ),
      ),
    );
    const { user } = renderLogin();
    await user.type(screen.getByLabelText(/email/i), 'owner@riverbend.test');
    await user.type(screen.getByLabelText(/^password/i), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(alert).toHaveTextContent('ref-123');
    expect(alert).not.toHaveTextContent('database');
  });

  it('explains why the user was signed out', () => {
    renderWithProviders(<LoginPage />, {
      role: null,
      route: ROUTES.LOGIN,
      path: ROUTES.LOGIN,
      preloadedState: { auth: { signedOutReason: 'session_expired' } },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Your session timed out');
  });
});

describe('Signup', () => {
  it('validates email, phone, password strength, confirmation and terms', async () => {
    const { user } = renderWithProviders(<SignupPage />, {
      role: null,
      route: ROUTES.SIGNUP,
      path: ROUTES.SIGNUP,
    });
    await user.type(screen.getByLabelText(/^email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/^phone/i), 'abc');
    await user.type(screen.getByLabelText(/^password/i), 'weakpass');
    await user.type(screen.getByLabelText(/confirm password/i), 'different');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid phone number')).toBeInTheDocument();
    expect(screen.getByText('Password must contain an uppercase letter')).toBeInTheDocument();
    expect(screen.getByText('Passwords must match')).toBeInTheDocument();
    expect(screen.getByText('You must accept the terms and conditions')).toBeInTheDocument();
    expect(screen.getByText('First name is required')).toBeInTheDocument();
  });

  it('maps a duplicate-email API error onto the field', async () => {
    const { user } = renderWithProviders(<SignupPage />, {
      role: null,
      route: ROUTES.SIGNUP,
      path: ROUTES.SIGNUP,
    });
    await user.type(screen.getByLabelText(/first name/i), 'Jane');
    await user.type(screen.getByLabelText(/last name/i), 'Doe');
    await user.type(screen.getByLabelText(/^email/i), 'admin@medicare.com');
    await user.type(screen.getByLabelText(/^phone/i), '+1 555 123 4567');
    await user.type(screen.getByLabelText(/organization/i), 'General Hospital');
    await user.type(screen.getByLabelText(/^password/i), 'Strong@Pass1');
    await user.type(screen.getByLabelText(/confirm password/i), 'Strong@Pass1');
    await user.click(screen.getByLabelText(/terms/i));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText('An account with this email already exists'),
    ).toBeInTheDocument();
  });

  it('shows the success state after creating an account', async () => {
    const { user } = renderWithProviders(<SignupPage />, {
      role: null,
      route: ROUTES.SIGNUP,
      path: ROUTES.SIGNUP,
    });
    await user.type(screen.getByLabelText(/first name/i), 'Jane');
    await user.type(screen.getByLabelText(/last name/i), 'Doe');
    await user.type(screen.getByLabelText(/^email/i), 'jane.doe@hospital.com');
    await user.type(screen.getByLabelText(/^phone/i), '+1 555 123 4567');
    await user.type(screen.getByLabelText(/organization/i), 'General Hospital');
    await user.type(screen.getByLabelText(/^password/i), 'Strong@Pass1');
    await user.type(screen.getByLabelText(/confirm password/i), 'Strong@Pass1');
    await user.click(screen.getByLabelText(/terms/i));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: 'Account created' })).toBeInTheDocument();
  });
});

describe('Reset password', () => {
  it('rejects a missing token', () => {
    renderWithProviders(<ResetPasswordPage />, {
      role: null,
      route: ROUTES.RESET_PASSWORD,
      path: ROUTES.RESET_PASSWORD,
    });
    expect(screen.getByRole('heading', { name: 'Invalid reset link' })).toBeInTheDocument();
  });
});

describe('Route guards', () => {
  const renderGuarded = (role, initialPath, authOverrides) => {
    const store = createAppStore({ auth: { ...createAuthState(role), ...authOverrides } });
    return render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route
              path={ROUTES.LOGIN}
              element={
                <AuthStepRoute step={ROUTES.LOGIN}>
                  <h1>Login screen</h1>
                </AuthStepRoute>
              }
            />
            <Route path={ROUTES.MFA_VERIFY} element={<h1>Code screen</h1>} />
            <Route path={ROUTES.SELECT_PRACTICE} element={<h1>Practice picker</h1>} />
            <Route path={WORKSPACE_ROUTE} element={<WorkspacePage />} />
            <Route
              path={`${WORKSPACE_ROUTE}${ROUTES.DASHBOARD}`}
              element={
                <WorkspacePage>
                  <Dashboard />
                </WorkspacePage>
              }
            />
            <Route
              path={`${WORKSPACE_ROUTE}${ROUTES.BILLING}`}
              element={
                <WorkspacePage>
                  <PermissionRoute permission={PERMISSIONS.BILLING_READ}>
                    <h1>Billing screen</h1>
                  </PermissionRoute>
                </WorkspacePage>
              }
            />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
  };

  it('redirects unauthenticated users to /login', () => {
    renderGuarded(null, '/test/dashboard');
    expect(screen.getByRole('heading', { name: 'Login screen' })).toBeInTheDocument();
  });

  it('sends a half-signed-in user (mfa_pending) to the code screen', () => {
    renderGuarded(ROLES.ADMIN, '/test/dashboard', {
      sessionState: 'mfa_pending',
      isAuthenticated: false,
    });
    expect(screen.getByRole('heading', { name: 'Code screen' })).toBeInTheDocument();
  });

  it('asks for a practice when none is selected', () => {
    renderGuarded(ROLES.DOCTOR, '/test/dashboard', {
      organization: null,
      organizations: [
        { id: 'a', code: 'a', name: 'A' },
        { id: 'b', code: 'b', name: 'B' },
      ],
    });
    expect(screen.getByRole('heading', { name: 'Practice picker' })).toBeInTheDocument();
  });

  it('keeps authenticated users away from /login (home is inside their practice)', () => {
    renderGuarded(ROLES.ADMIN, ROUTES.LOGIN);
    expect(screen.getByRole('heading', { name: 'Dashboard home' })).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/test/dashboard');
  });

  it('serves app pages under the organization code', () => {
    renderGuarded(ROLES.ACCOUNTANT, '/test/billing');
    expect(screen.getByRole('heading', { name: 'Billing screen' })).toBeInTheDocument();
  });

  it('moves an old link without a workspace into the practice', () => {
    renderGuarded(ROLES.ACCOUNTANT, '/billing');
    expect(screen.getByRole('heading', { name: 'Billing screen' })).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/test/billing');
  });

  it("moves another practice's URL into the current practice", () => {
    renderGuarded(ROLES.ACCOUNTANT, '/northgate/billing');
    expect(screen.getByTestId('current-path')).toHaveTextContent('/test/billing');
  });

  it('serves super admins from /platform', () => {
    const admin = createAuthState(ROLES.ADMIN);
    renderGuarded(ROLES.ADMIN, '/test/dashboard', {
      user: { ...admin.user, isSuperAdmin: true, isPlatformStaff: true },
      organization: null,
    });
    expect(screen.getByRole('heading', { name: 'Dashboard home' })).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/platform/dashboard');
  });

  it('blocks routes the role has no permission for', () => {
    renderGuarded(ROLES.DOCTOR, '/test/billing');
    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.queryByText('Billing screen')).not.toBeInTheDocument();
  });

  it('allows routes the role is permitted to see', () => {
    renderGuarded(ROLES.ACCOUNTANT, '/test/billing');
    expect(screen.getByRole('heading', { name: 'Billing screen' })).toBeInTheDocument();
  });
});

describe('Logout', () => {
  it('signs the user out from the account menu', async () => {
    const { default: UserMenu } = await import('@/components/layout/Header/UserMenu');
    const { user, store } = renderWithProviders(<UserMenu />);
    await user.click(screen.getByRole('button', { name: /account menu/i }));
    await user.click(screen.getByRole('menuitem', { name: /logout/i }));
    await vi.waitFor(() => expect(store.getState().auth.isAuthenticated).toBe(false));
    expect(store.getState().auth.sessionState).toBeNull();
  });
});
