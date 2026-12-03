import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { useNavigate } from '../useWorkspaceNavigate';
import {
  getWorkspace,
  getWorkspaceFromPath,
  getWorkspaceHome,
  stripWorkspace,
  toWorkspacePath,
} from '../workspace';
import { Link } from '../workspaceNavigation';

describe('workspace paths', () => {
  it('picks /platform for super admins and the organization code otherwise', () => {
    expect(
      getWorkspace({
        user: { isSuperAdmin: true, isPlatformStaff: true },
        organization: { code: 'x' },
      }),
    ).toBe('platform');
    expect(
      getWorkspace({ user: { isSuperAdmin: false }, organization: { code: 'riverbend-demo' } }),
    ).toBe('riverbend-demo');
    expect(getWorkspace({ user: { isSuperAdmin: false }, organization: null })).toBeNull();
    expect(getWorkspace({ user: null })).toBeNull();
  });

  it('prefixes app paths only', () => {
    expect(toWorkspacePath('riverbend-demo', '/patients/PT-1')).toBe(
      '/riverbend-demo/patients/PT-1',
    );
    expect(toWorkspacePath('platform', '/billing/invoices?action=create')).toBe(
      '/platform/billing/invoices?action=create',
    );
    expect(toWorkspacePath('riverbend', { pathname: '/doctors', search: '?q=a' })).toEqual({
      pathname: '/riverbend/doctors',
      search: '?q=a',
    });
    // Sign-in pages, already-scoped, relative and history-delta targets are left alone.
    expect(toWorkspacePath('riverbend', ROUTES.LOGIN)).toBe(ROUTES.LOGIN);
    expect(toWorkspacePath('riverbend', '/riverbend/patients')).toBe('/riverbend/patients');
    expect(toWorkspacePath('riverbend', 'edit')).toBe('edit');
    expect(toWorkspacePath('riverbend', -1)).toBe(-1);
    expect(toWorkspacePath(null, '/patients')).toBe('/patients');
  });

  it('reads and strips the workspace segment of a URL', () => {
    expect(getWorkspaceFromPath('/riverbend-demo/dashboards/doctor')).toBe('riverbend-demo');
    expect(getWorkspaceFromPath('/patients/PT-1')).toBeNull();
    expect(getWorkspaceFromPath('/login/verify')).toBeNull();
    expect(stripWorkspace('/riverbend-demo/dashboards/doctor')).toBe('/dashboards/doctor');
    expect(stripWorkspace('/platform')).toBe('/');
    expect(stripWorkspace('/patients')).toBe('/patients');
  });

  it("lands on the role's home dashboard inside the workspace", () => {
    expect(
      getWorkspaceHome({
        user: { role: 'doctor', isSuperAdmin: false, permissions: ['dashboard.doctor'] },
        organization: { code: 'riverbend-demo' },
      }),
    ).toMatch(/^\/riverbend-demo\//);
    // Platform users land on the tenant dashboard (or the first platform page their role allows).
    expect(
      getWorkspaceHome({
        user: { role: 'admin', isSuperAdmin: true, isPlatformStaff: true, permissions: [] },
      }),
    ).toBe('/platform/dashboards/tenants');
    expect(
      getWorkspaceHome({
        user: {
          role: 'admin',
          isSuperAdmin: true,
          isPlatformStaff: true,
          permissions: [],
          platformPermissions: ['staff.view'],
        },
      }),
    ).toBe('/platform/team');
  });
});

describe('workspace links', () => {
  const NavigateButton = () => {
    const navigate = useNavigate();
    return (
      <button type="button" onClick={() => navigate(ROUTES.APPOINTMENTS)}>
        Go
      </button>
    );
  };

  const renderAt = (route) =>
    render(
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <Link to={ROUTES.PATIENTS}>Patients</Link>
                <Link to={ROUTES.LOGIN}>Sign in</Link>
                <NavigateButton />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

  it('keeps app links inside the current workspace', () => {
    renderAt('/riverbend-demo/dashboard');
    expect(screen.getByRole('link', { name: 'Patients' })).toHaveAttribute(
      'href',
      '/riverbend-demo/patients',
    );
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', ROUTES.LOGIN);
  });

  it('uses /platform for the super admin workspace', () => {
    renderAt('/platform/dashboard');
    expect(screen.getByRole('link', { name: 'Patients' })).toHaveAttribute(
      'href',
      '/platform/patients',
    );
  });
});
