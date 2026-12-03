import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { setupAuthSync } from '@/app/authSync';
import { createAppStore } from '@/app/store';
import { ROLE_PERMISSIONS, ROLES } from '@/constants/roles';
import { mockDomainSession } from '@/services/mockDomainSession';

export const TEST_USERS = {
  [ROLES.ADMIN]: {
    id: 'USR-1',
    firstName: 'Alex',
    lastName: 'Morgan',
    email: 'admin@medicare.com',
    role: ROLES.ADMIN,
  },
  [ROLES.DOCTOR]: {
    id: 'USR-2',
    firstName: 'Sarah',
    lastName: 'Smith',
    email: 'doctor@medicare.com',
    role: ROLES.DOCTOR,
    doctorId: 'DR-101',
  },
  [ROLES.RECEPTIONIST]: {
    id: 'USR-4',
    firstName: 'Ryan',
    lastName: 'Lee',
    email: 'reception@medicare.com',
    role: ROLES.RECEPTIONIST,
  },
  [ROLES.ACCOUNTANT]: {
    id: 'USR-5',
    firstName: 'Priya',
    lastName: 'Shah',
    email: 'accounts@medicare.com',
    role: ROLES.ACCOUNTANT,
  },
};

const FAR_FUTURE = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

/**
 * Auth state for an active API session with the given app role (the mock hospital-data
 * API gets the matching demo user). Pass `null` for a signed-out state.
 */
export const createAuthState = (role = ROLES.ADMIN) => {
  const base = {
    initialized: true,
    loading: false,
    error: null,
    signedOutReason: null,
    recoveryCodes: null,
  };
  if (!role) {
    mockDomainSession.clear();
    return {
      ...base,
      sessionState: null,
      isAuthenticated: false,
      user: null,
      organization: null,
      organizations: [],
      idleExpiresAt: null,
      absoluteExpiresAt: null,
      recoveryCodesRemaining: null,
    };
  }
  const testUser = TEST_USERS[role];
  mockDomainSession.setUser(testUser.id);
  const organization = { id: 'org-test', code: 'test', name: 'Test Practice' };
  return {
    ...base,
    sessionState: 'active',
    isAuthenticated: true,
    user: {
      ...testUser,
      fullName: `${testUser.firstName} ${testUser.lastName}`,
      permissions: ROLE_PERMISSIONS[role],
      isSuperAdmin: false,
      isPlatformStaff: false,
      apiRoles: [],
      apiPermissions: [],
      organizationName: organization.name,
      avatar: null,
    },
    organization: { ...organization, roleCodes: [role], permissions: [], credentialType: 'none' },
    organizations: [organization],
    idleExpiresAt: FAR_FUTURE(),
    absoluteExpiresAt: FAR_FUTURE(),
    recoveryCodesRemaining: 10,
  };
};

/**
 * Render with Redux store + router. By default the user is a signed-in admin.
 *
 * @param {import('react').ReactElement} ui
 * @param {{ route?: string, path?: string, role?: string|null, preloadedState?: object, extraRoutes?: Array<{ path: string, element: import('react').ReactElement }> }} options
 *   `path` is the route pattern the UI is mounted on (e.g. '/patients/:id') so `useParams` works.
 */
export const renderWithProviders = (
  ui,
  { route = '/', path = '*', role = ROLES.ADMIN, preloadedState, extraRoutes = [] } = {},
) => {
  const auth = createAuthState(role);
  const store = createAppStore({ ...preloadedState, auth: { ...auth, ...preloadedState?.auth } });
  setupAuthSync(store); // same 401 / MFA-required wiring as main.jsx
  const user = userEvent.setup();

  const result = render(
    <Provider store={store}>
      <MemoryRouter
        initialEntries={[route]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path={path} element={ui} />
          {extraRoutes.map((extra) => (
            <Route key={extra.path} path={extra.path} element={extra.element} />
          ))}
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  return { ...result, store, user };
};

export * from '@testing-library/react';
