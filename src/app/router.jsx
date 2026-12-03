import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import AuthLayout from '@/components/layout/AuthLayout';
import MainLayout from '@/components/layout/MainLayout';
import { ROUTES } from '@/constants/routes';
import RouteErrorPage from '@/features/errors/pages/RouteErrorPage';
import AuthStepRoute from '@/routes/AuthStepRoute';
import PermissionRoute from '@/routes/PermissionRoute';
import ProtectedRoute from '@/routes/ProtectedRoute';
import PublicRoute from '@/routes/PublicRoute';
import { APP_ROUTES } from '@/routes/routeConfig';
import HomeRedirect from '@/routes/HomeRedirect';
import { WORKSPACE_ROUTE } from '@/routes/workspace';
import WorkspaceRoute from '@/routes/WorkspaceRoute';

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const SignupPage = lazy(() => import('@/features/auth/pages/SignupPage'));
const MfaVerifyPage = lazy(() => import('@/features/auth/pages/MfaVerifyPage'));
const MfaSetupPage = lazy(() => import('@/features/auth/pages/MfaSetupPage'));
const RecoveryCodesPage = lazy(() => import('@/features/auth/pages/RecoveryCodesPage'));
const SetPasswordPage = lazy(() => import('@/features/auth/pages/SetPasswordPage'));
const SelectPracticePage = lazy(() => import('@/features/auth/pages/SelectPracticePage'));
const NoAccessPage = lazy(() => import('@/features/auth/pages/NoAccessPage'));

/** Sign-in steps, each shown only when the session `state` calls for it. */
const AUTH_STEPS = [
  [ROUTES.LOGIN, LoginPage],
  [ROUTES.SET_PASSWORD, SetPasswordPage],
  [ROUTES.MFA_SETUP, MfaSetupPage],
  [ROUTES.MFA_RECOVERY_CODES, RecoveryCodesPage],
  [ROUTES.MFA_VERIFY, MfaVerifyPage],
  [ROUTES.SELECT_PRACTICE, SelectPracticePage],
  [ROUTES.NO_ACCESS, NoAccessPage],
];
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'));
const ForbiddenPage = lazy(() => import('@/features/errors/pages/ForbiddenPage'));
const NotFoundPage = lazy(() => import('@/features/errors/pages/NotFoundPage'));

/** '/patients/:id' -> 'patients/:id' (relative to the workspace route). */
const toChildPath = (path) => path.replace(/^\//, '');

export const routes = [
  { path: ROUTES.ROOT, element: <HomeRedirect /> },
  {
    element: <AuthLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      ...AUTH_STEPS.map(([path, Page]) => ({
        path,
        element: (
          <AuthStepRoute step={path}>
            <Page />
          </AuthStepRoute>
        ),
      })),
      {
        path: ROUTES.SIGNUP,
        element: (
          <PublicRoute>
            <SignupPage />
          </PublicRoute>
        ),
      },
      {
        path: ROUTES.FORGOT_PASSWORD,
        element: (
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        ),
      },
      {
        path: ROUTES.RESET_PASSWORD,
        element: (
          <PublicRoute allowAuthenticated>
            <ResetPasswordPage />
          </PublicRoute>
        ),
      },
    ],
  },
  {
    // App pages live in the session's workspace: /platform/... (super admin) or
    // /<organization code>/... - see routes/workspace.js.
    path: WORKSPACE_ROUTE,
    element: (
      <ProtectedRoute>
        <WorkspaceRoute>
          <MainLayout />
        </WorkspaceRoute>
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomeRedirect /> },
      ...APP_ROUTES.map(
        ({ path, permission, platformOnly, platformPermission, orgPermission, Component }) => ({
          path: toChildPath(path),
          element: (
            <PermissionRoute
              permission={permission}
              platformOnly={platformOnly}
              platformPermission={platformPermission}
              orgPermission={orgPermission}
            >
              <Component />
            </PermissionRoute>
          ),
        }),
      ),
      { path: toChildPath(ROUTES.FORBIDDEN), element: <ForbiddenPage /> },
      { path: ROUTES.NOT_FOUND, element: <NotFoundPage /> },
    ],
  },
];

/** Opt in to React Router v7 behaviour now so the upgrade is a no-op. */
export const ROUTER_FUTURE_FLAGS = {
  v7_relativeSplatPath: true,
  v7_fetcherPersist: true,
  v7_normalizeFormMethod: true,
  v7_skipActionErrorRevalidation: true,
};

export const createAppRouter = () => createBrowserRouter(routes, { future: ROUTER_FUTURE_FLAGS });
