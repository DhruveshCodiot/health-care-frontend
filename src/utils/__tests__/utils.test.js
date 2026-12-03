import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { ROLES } from '@/constants/roles';
import { NAVIGATION } from '@/routes/navigationConfig';
import { getBreadcrumbs } from '@/routes/routeConfig';
import { normalizeError } from '../error';
import { formatCurrency, formatPercent } from '../formatCurrency';
import { calculateAge, toInputDate } from '../formatDate';
import { compactObject, getInitials, sortBy } from '../helpers';
import { filterNavigationByPermission, hasPermission } from '../permissions';
import { getHomeRoute } from '../navigation';
import { ROLE_PERMISSIONS } from '@/constants/roles';
import { ROUTES } from '@/constants/routes';

describe('normalizeError', () => {
  const httpError = (status, data = {}) => ({ isAxiosError: true, response: { status, data } });

  it.each([
    [401, MESSAGES.UNAUTHORIZED],
    [403, MESSAGES.FORBIDDEN],
    [404, MESSAGES.NOT_FOUND],
    [429, MESSAGES.RATE_LIMITED],
    [500, MESSAGES.SERVER_ERROR],
    [503, MESSAGES.SERVICE_UNAVAILABLE],
  ])('maps %i to a friendly message', (status, message) => {
    expect(normalizeError(httpError(status)).message).toBe(message);
  });

  it('extracts field errors and uses the validation message', () => {
    const error = normalizeError(
      httpError(422, {
        message: 'Validation failed',
        errors: [{ field: 'email', message: 'Email is invalid' }],
      }),
    );
    expect(error.fieldErrors).toEqual({ email: 'Email is invalid' });
    expect(error.message).toBe(MESSAGES.VALIDATION_ERROR);
  });

  it('never surfaces 5xx backend messages', () => {
    expect(normalizeError(httpError(500, { message: 'SQL syntax error near users' })).message).toBe(
      MESSAGES.SERVER_ERROR,
    );
  });

  it('handles network errors and timeouts', () => {
    expect(normalizeError({ isAxiosError: true }).code).toBe('NETWORK');
    expect(normalizeError({ isAxiosError: true, code: 'ECONNABORTED' }).message).toBe(
      MESSAGES.TIMEOUT_ERROR,
    );
  });

  it('is idempotent', () => {
    const once = normalizeError(httpError(404));
    expect(normalizeError(once)).toBe(once);
  });
});

describe('permissions', () => {
  const doctor = { role: ROLES.DOCTOR };

  it('falls back to role permissions', () => {
    expect(hasPermission(doctor, PERMISSIONS.PATIENTS_READ)).toBe(true);
    expect(hasPermission(doctor, PERMISSIONS.BILLING_READ)).toBe(false);
  });

  it('prefers explicit permissions and supports wildcards', () => {
    expect(
      hasPermission({ role: ROLES.DOCTOR, permissions: ['billing.*'] }, PERMISSIONS.BILLING_DELETE),
    ).toBe(true);
    expect(hasPermission({ role: ROLES.NURSE, permissions: ['*'] }, PERMISSIONS.STAFF_WRITE)).toBe(
      true,
    );
  });

  it('filters navigation (including nested items) by permission', () => {
    const visible = NAVIGATION.flatMap((section) =>
      filterNavigationByPermission(section.items, doctor),
    ).map((item) => item.key);
    expect(visible).toContain('patients');
    expect(visible).not.toContain('billing');
    expect(visible).not.toContain('staff');
  });
});

describe('formatting', () => {
  it('formats currency', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
    expect(formatCurrency(null)).toBe('—');
    expect(formatCurrency(2_500_000, { compact: true })).toBe('$2.5M');
  });

  it('formats percentages with sign', () => {
    expect(formatPercent(4.2, { signed: true })).toBe('+4.2%');
  });

  it('computes ages and input dates', () => {
    expect(calculateAge('1990-06-15', new Date('2026-06-14'))).toBe(35);
    expect(calculateAge('1990-06-15', new Date('2026-06-15'))).toBe(36);
    expect(toInputDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('helpers', () => {
  it('builds initials', () => {
    expect(getInitials('Sarah Jane Smith')).toBe('SJ');
  });

  it('drops empty query params', () => {
    expect(compactObject({ a: 1, b: '', c: null, d: undefined, e: 0 })).toEqual({ a: 1, e: 0 });
  });

  it('sorts numbers and strings naturally', () => {
    expect(sortBy([{ v: 'PT-10' }, { v: 'PT-9' }], 'v').map((x) => x.v)).toEqual(['PT-9', 'PT-10']);
    expect(sortBy([{ v: 1 }, { v: 3 }, { v: 2 }], 'v', 'desc').map((x) => x.v)).toEqual([3, 2, 1]);
  });
});

describe('breadcrumbs', () => {
  it('builds a trail from nested paths', () => {
    expect(getBreadcrumbs('/patients/PT-1001/edit')).toEqual([
      { label: 'Patients', path: '/patients' },
      { label: 'PT-1001', path: '/patients/PT-1001' },
      { label: 'Edit', path: '/patients/PT-1001/edit' },
    ]);
  });

  it('prefers static segments over params', () => {
    expect(getBreadcrumbs('/patients/new').at(-1)).toEqual({
      label: 'Add Patient',
      path: '/patients/new',
    });
  });
});

describe('getHomeRoute', () => {
  const asUser = (role) => ({ role, permissions: ROLE_PERMISSIONS[role] });

  it('sends each role to its dashboard', () => {
    expect(getHomeRoute(asUser(ROLES.DOCTOR))).toBe(ROUTES.DASHBOARD_DOCTOR);
    expect(getHomeRoute(asUser(ROLES.NURSE))).toBe(ROUTES.DASHBOARD_NURSE_STATION);
    expect(getHomeRoute(asUser(ROLES.RECEPTIONIST))).toBe(ROUTES.DASHBOARD_FRONT_DESK);
    expect(getHomeRoute(asUser(ROLES.ACCOUNTANT))).toBe(ROUTES.DASHBOARD_FINANCE);
  });

  it('falls back to the overview dashboard', () => {
    expect(getHomeRoute(asUser(ROLES.ADMIN))).toBe(ROUTES.DASHBOARD);
    expect(getHomeRoute(asUser(ROLES.PHARMACIST))).toBe(ROUTES.DASHBOARD);
    expect(getHomeRoute(null)).toBe(ROUTES.DASHBOARD);
  });

  it('only shows role dashboards a user is permitted to see', () => {
    const visible = NAVIGATION.flatMap((section) =>
      filterNavigationByPermission(section.items, asUser(ROLES.ACCOUNTANT)),
    ).map((item) => item.key);
    expect(visible).toContain('dash-finance');
    expect(visible).not.toContain('dash-doctor');
  });
});
