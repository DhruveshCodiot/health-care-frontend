import { http, HttpResponse } from 'msw';
import { ENV } from '@/config/env';
import { ALL_PLATFORM_PERMISSIONS } from '@/constants/platformPermissions';
import { findPlatformAccess } from '../data/platform';

/**
 * Offline stand-in for the API's sign-in and session endpoints (VITE_MOCK_AUTH=true, and in tests).
 * Follows the same contract as the real server: `{ data, message }` / `{ error }`, session
 * states, CSRF on writes, MFA enrollment + verify, recovery codes, practice selection.
 * One browser = one session, kept in memory (the real API uses an HttpOnly cookie).
 * Payload encryption is not emulated - run it with VITE_API_ENCRYPTION=off.
 */
export const MOCK_PASSWORD = 'Riverstone-Lantern-2026';
export const MOCK_MFA_CODE = '123456';
const MAX_MFA_FAILURES = 5;
const IDLE_MS = 15 * 60 * 1000;
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;

const ORGS = {
  riverbend: { id: 'org-riverbend', code: 'riverbend', name: 'Riverbend Physical Therapy' },
  northgate: { id: 'org-northgate', code: 'northgate', name: 'Northgate Rehab' },
};

/** Mirrors the guide's demo accounts (+ superadmin). `enrolled` = MFA already set up. */
const createAccounts = () => [
  {
    id: 'u-super',
    email: 'superadmin@flowehr.test',
    fullName: 'Morgan Demo-Superadmin',
    isSuperAdmin: true,
    enrolled: false,
    memberships: [],
  },
  {
    // Platform staff: their platform role (mocks/data/platform.js) limits the console.
    id: 'u-platform-onboarding',
    email: 'onboarding@flowehr.test',
    fullName: 'Owen Onboarding',
    isPlatformStaff: true,
    enrolled: true,
    memberships: [],
  },
  {
    id: 'u-platform-support',
    email: 'support@flowehr.test',
    fullName: 'Sofia Support',
    isPlatformStaff: true,
    enrolled: true,
    memberships: [],
  },
  {
    id: 'u-owner',
    email: 'owner@riverbend.test',
    fullName: 'Olivia Owner',
    enrolled: true,
    memberships: [{ org: 'riverbend', roleCodes: ['owner'], credentialType: 'none' }],
  },
  {
    id: 'u-front',
    email: 'frontdesk@riverbend.test',
    fullName: 'Frank Desk',
    enrolled: true,
    memberships: [{ org: 'riverbend', roleCodes: ['front_desk'], credentialType: 'none' }],
  },
  {
    id: 'u-pt',
    email: 'pt@riverbend.test',
    fullName: 'Priya Therapist',
    enrolled: false,
    memberships: [{ org: 'riverbend', roleCodes: ['pt'], credentialType: 'PT' }],
  },
  {
    id: 'u-floater',
    email: 'floater@example.test',
    fullName: 'Fiona Floater',
    enrolled: true,
    memberships: [
      { org: 'riverbend', roleCodes: ['pt'], credentialType: 'PT' },
      { org: 'northgate', roleCodes: ['pt'], credentialType: 'PT' },
    ],
  },
  {
    // Created by an administrator with a temporary password: must set their own first.
    id: 'u-newhire',
    email: 'newhire@riverbend.test',
    fullName: 'Nina Newhire',
    enrolled: false,
    mustChangePassword: true,
    memberships: [{ org: 'riverbend', roleCodes: ['front_desk'], credentialType: 'none' }],
  },
  {
    id: 'u-suspended',
    email: 'suspended@riverbend.test',
    fullName: 'Sam Suspended',
    enrolled: true,
    memberships: [],
  },
];

/** The user's sessions on other devices, as GET /auth/sessions lists them. */
const createOtherSessions = () => [
  {
    id: 'sess-iphone',
    ip: '172.20.8.117',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    authenticatedAt: Date.now() - 26 * 60 * 60 * 1000,
    lastSeenAt: Date.now() - 3 * 60 * 60 * 1000,
  },
  {
    id: 'sess-mac',
    ip: '192.168.1.44',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.6; rv:131.0) Gecko/20100101 Firefox/131.0',
    authenticatedAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    lastSeenAt: Date.now() - 2 * 24 * 60 * 60 * 1000,
  },
];

let accounts = createAccounts();
let session = null;
let usedRecoveryCodes = new Set();
let otherSessions = createOtherSessions();

/** The signed-in mock session's organization code (for the organization mocks), or null. */
export const getMockOrganizationCode = () => session?.organization ?? null;

/** Reset all mock state (tests call this between cases). */
export const resetAuthMock = () => {
  accounts = createAccounts();
  session = null;
  usedRecoveryCodes = new Set();
  otherSessions = createOtherSessions();
};

/** A well-formed reset token (43 URL-safe characters); one starting with `expired` is rejected. */
export const MOCK_RESET_TOKEN = 'q3Vn1lYzW0m8m2c6m0lH2h0r8E6qkJ9xv3cN8uYp1aA';

/** Test helper: start in a given state without clicking through the UI. */
export const seedAuthSession = (email, state = 'active', organizationCode) => {
  const account = accounts.find((item) => item.email === email);
  session = newSession(account, state);
  if (organizationCode) session.organization = organizationCode;
  return session;
};

export const recoveryCodesFor = (account) =>
  Array.from({ length: 10 }, (_, index) => {
    const seed = `${account.id}${index}`.toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    const block = (offset) => seed.padEnd(16, 'K').slice(offset, offset + 4);
    return `${block(0)}-${block(4)}-R${String(index).padStart(3, '0')}-QRST`;
  });

const url = (path) => `${ENV.apiBaseUrl}${path}`;
const token = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const ok = (data, message = 'Request completed successfully.') =>
  HttpResponse.json({ data, message });
const fail = (status, code, message, details) =>
  HttpResponse.json(
    { error: { code, message, ...(details ? { details } : {}), correlationId: token() } },
    { status },
  );

const newSession = (account, state) => {
  const now = Date.now();
  return {
    id: `sess-${token()}`,
    authenticatedAt: now,
    accountId: account.id,
    state,
    csrfToken: token(),
    organization: account.memberships.length === 1 ? account.memberships[0].org : null,
    failures: 0,
    enrollmentSecret: null,
    idleExpiresAt: now + IDLE_MS,
    absoluteExpiresAt: now + ABSOLUTE_MS,
  };
};

const accountOf = () => accounts.find((item) => item.id === session?.accountId);

const sessionView = (extra = {}) => {
  const account = accountOf();
  const membership = account.memberships.find((item) => item.org === session.organization);
  const active = session.state === 'active';
  const org = membership ? ORGS[membership.org] : null;
  const permissions = active
    ? [
        ...(account.isSuperAdmin ? ['platform.organizations.read'] : []),
        ...(membership ? ['members.read', 'audit.read'] : []),
      ]
    : [];
  // Platform console: an active membership with an active role (as the API decides it).
  // A super admin holds every platform permission; staff hold role + extra permissions.
  const platform =
    active && (account.isSuperAdmin || account.isPlatformStaff)
      ? findPlatformAccess(account.email)
      : null;
  const platformActive =
    Boolean(account.isSuperAdmin) ||
    (platform?.member.status === 'active' && platform?.role?.status === 'active');
  const isPlatformStaff =
    active && (Boolean(account.isSuperAdmin) || (Boolean(platform) && platformActive));
  let platformRole = null;
  if (isPlatformStaff)
    platformRole = platform?.role
      ? { id: platform.role.id, name: platform.role.name }
      : { id: 'PR-1001', name: 'Super Admin' };
  let platformPermissions = [];
  if (isPlatformStaff)
    platformPermissions = account.isSuperAdmin
      ? [...ALL_PLATFORM_PERMISSIONS]
      : platform.permissions;
  return {
    state: session.state,
    user: {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      isSuperAdmin: Boolean(account.isSuperAdmin),
      isPlatformStaff,
      platformRole,
      platformPermissions,
      roles: active
        ? [...(account.isSuperAdmin ? ['super_admin'] : []), ...(membership?.roleCodes ?? [])]
        : [],
      permissions,
    },
    csrfToken: session.csrfToken,
    idleExpiresAt: new Date(session.idleExpiresAt).toISOString(),
    absoluteExpiresAt: new Date(session.absoluteExpiresAt).toISOString(),
    organization:
      active && org
        ? {
            ...org,
            roleCodes: membership.roleCodes,
            permissions: ['members.read', 'audit.read'],
            branchAccess: { mode: 'all' },
            credentialType: membership.credentialType,
          }
        : null,
    organizations: active ? account.memberships.map((item) => ({ ...ORGS[item.org] })) : [],
    recoveryCodesRemaining: account.enrolled
      ? recoveryCodesFor(account).filter((code) => !usedRecoveryCodes.has(code)).length
      : 0,
    ...extra,
  };
};

/** Shared request checks. Returns an error response, or null to continue. */
const guard = (request, { states, csrf = true } = {}) => {
  if (!session) return fail(401, 'unauthenticated', 'Sign in to continue.');
  if (Date.now() > session.idleExpiresAt || Date.now() > session.absoluteExpiresAt) {
    session = null;
    return fail(401, 'session_expired', 'Your session timed out.');
  }
  if (csrf && request.headers.get('X-CSRF-Token') !== session.csrfToken) {
    return fail(403, 'csrf_failed', 'Missing or invalid CSRF token.');
  }
  if (states && !states.includes(session.state)) {
    if (session.state === 'mfa_enrollment')
      return fail(401, 'mfa_enrollment_required', 'Set up multi-factor authentication first.');
    if (session.state === 'mfa_pending')
      return fail(401, 'mfa_required', 'Enter your authentication code first.');
    if (session.state === 'password_change_required')
      return fail(403, 'password_change_required', 'Set your own password first.');
    return fail(409, 'mfa_not_pending', 'Multi-factor authentication is not pending.');
  }
  session.idleExpiresAt = Date.now() + IDLE_MS; // any call resets the idle timer
  return null;
};

const readJson = async (request) => {
  const text = await request.text();
  return text ? JSON.parse(text) : {};
};

export const authSessionHandlers = [
  http.post(url('/auth/login'), async ({ request }) => {
    const { email = '', password = '' } = await readJson(request);
    const account = accounts.find((item) => item.email === String(email).trim().toLowerCase());
    if (!account || password !== MOCK_PASSWORD) {
      return fail(401, 'invalid_credentials', 'Invalid email or password');
    }
    const mfaState = account.enrolled ? 'mfa_pending' : 'mfa_enrollment';
    session = newSession(
      account,
      account.mustChangePassword ? 'password_change_required' : mfaState,
    );
    return ok(
      sessionView(),
      'Password verified. Complete multi-factor authentication to continue.',
    );
  }),

  http.get(
    url('/auth/session'),
    ({ request }) => guard(request, { csrf: false }) ?? ok(sessionView()),
  ),

  http.post(url('/auth/mfa/enrollment'), ({ request }) => {
    const denied = guard(request);
    if (denied) return denied;
    if (session.state !== 'mfa_enrollment')
      return fail(409, 'mfa_already_enrolled', 'MFA is already set up.');
    session.enrollmentSecret = 'JBSWY3DPEHPK3PXP';
    const account = accountOf();
    return ok({
      secret: session.enrollmentSecret,
      otpauthUri: `otpauth://totp/MediCare:${encodeURIComponent(account.email)}?secret=${session.enrollmentSecret}&issuer=MediCare`,
    });
  }),

  http.post(url('/auth/mfa/enrollment/confirm'), async ({ request }) => {
    const denied = guard(request);
    if (denied) return denied;
    if (session.state !== 'mfa_enrollment')
      return fail(409, 'mfa_already_enrolled', 'MFA is already set up.');
    if (!session.enrollmentSecret)
      return fail(409, 'mfa_enrollment_not_started', 'Start enrollment first.');
    const { code } = await readJson(request);
    if (!/^\d{6}$/.test(String(code ?? ''))) {
      return fail(400, 'validation_failed', 'Validation failed', [
        'code must match /^\\d{6}$/ regular expression',
      ]);
    }
    if (code !== MOCK_MFA_CODE) return fail(401, 'invalid_mfa_code', 'Incorrect code');
    const account = accountOf();
    account.enrolled = true;
    session.state = 'active';
    session.csrfToken = token();
    return ok(sessionView({ recoveryCodes: recoveryCodesFor(account) }));
  }),

  http.post(url('/auth/mfa/verify'), async ({ request }) => {
    const denied = guard(request, { states: ['mfa_pending'] });
    if (denied) return denied;
    const { code, recoveryCode } = await readJson(request);
    const account = accountOf();
    const normalized = String(recoveryCode ?? '')
      .toUpperCase()
      .replace(/[\s-]/g, '');
    const recovery = recoveryCodesFor(account).find(
      (item) => item.replace(/-/g, '') === normalized && !usedRecoveryCodes.has(item),
    );
    const valid = recoveryCode ? Boolean(recovery) : code === MOCK_MFA_CODE;
    if (!valid) {
      session.failures += 1;
      if (session.failures >= MAX_MFA_FAILURES) session = null;
      return fail(401, 'invalid_mfa_code', 'Incorrect code');
    }
    if (recovery) usedRecoveryCodes.add(recovery);
    session.state = 'active';
    session.csrfToken = token();
    return ok(sessionView());
  }),

  /** Step-up: password + current code unlock sensitive actions (the mock never asks). */
  http.post(url('/auth/reauthenticate'), async ({ request }) => {
    const denied = guard(request, { states: ['active'] });
    if (denied) return denied;
    const { password, code } = await readJson(request);
    if (password !== MOCK_PASSWORD) return fail(401, 'invalid_credentials', 'Incorrect password');
    if (code !== MOCK_MFA_CODE) return fail(401, 'invalid_mfa_code', 'Incorrect code');
    return ok(null, 'Re-authenticated');
  }),

  http.post(url('/auth/session/organization'), async ({ request }) => {
    const denied = guard(request, { states: ['active'] });
    if (denied) return denied;
    const { organizationId } = await readJson(request);
    const membership = accountOf().memberships.find((item) => ORGS[item.org].id === organizationId);
    if (!membership)
      return fail(403, 'organization_access_denied', 'You are not active in that practice.');
    session.organization = membership.org;
    return ok(sessionView());
  }),

  http.post(url('/auth/logout'), ({ request }) => {
    const denied = guard(request, { csrf: Boolean(session) });
    session = null;
    return denied ?? ok(null, 'Signed out.');
  }),

  http.post(url('/auth/logout-all'), ({ request }) => {
    const denied = guard(request, { states: ['active'] });
    if (denied) return denied;
    session = null;
    otherSessions = [];
    return ok(null, 'Signed out everywhere.');
  }),

  // Devices: the server fills in IP and user agent from the request itself.
  http.get(url('/auth/sessions'), ({ request }) => {
    const denied = guard(request, { states: ['active'], csrf: false });
    if (denied) return denied;
    const iso = (time) => new Date(time).toISOString();
    const current = {
      id: session.id,
      current: true,
      ip: '127.0.0.1',
      userAgent: request.headers.get('User-Agent') ?? globalThis.navigator?.userAgent ?? '',
      authenticatedAt: iso(session.authenticatedAt),
      lastSeenAt: iso(Date.now()),
    };
    const others = otherSessions.map((item) => ({
      ...item,
      current: false,
      authenticatedAt: iso(item.authenticatedAt),
      lastSeenAt: iso(item.lastSeenAt),
    }));
    return ok([current, ...others]);
  }),

  http.delete(url('/auth/sessions/:sessionId'), ({ request, params }) => {
    const denied = guard(request, { states: ['active'] });
    if (denied) return denied;
    if (params.sessionId === session.id) {
      session = null;
      return ok(null, 'Session ended.');
    }
    if (!otherSessions.some((item) => item.id === params.sessionId)) {
      return fail(404, 'not_found', 'Session not found.');
    }
    otherSessions = otherSessions.filter((item) => item.id !== params.sessionId);
    return ok(null, 'Session ended.');
  }),

  // Password recovery: the same answer whether or not the account exists.
  http.post(url('/auth/password/forgot'), async ({ request }) => {
    const { email } = await readJson(request);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? ''))) {
      return fail(400, 'validation_failed', 'Validation failed', ['email must be an email']);
    }
    return HttpResponse.json(
      { data: null, message: 'If an account exists for that email, a reset link has been sent.' },
      { status: 202 },
    );
  }),

  http.post(url('/auth/password/reset'), async ({ request }) => {
    const { token: resetToken, newPassword } = await readJson(request);
    const details = [
      ...(/^[A-Za-z0-9_-]{43}$/.test(String(resetToken ?? ''))
        ? []
        : ['token must match /^[A-Za-z0-9_-]{43}$/ regular expression']),
      ...newPasswordProblems(newPassword),
    ];
    if (details.length) return fail(400, 'validation_failed', 'Validation failed', details);
    if (resetToken.startsWith('expired')) {
      return fail(400, 'invalid_reset_token', 'This reset link is invalid or has expired.');
    }
    session = null; // a reset ends every session
    otherSessions = [];
    return ok(null, 'Password reset. Sign in with your new password.');
  }),

  http.post(url('/auth/password/initial'), async ({ request }) => {
    const denied = guard(request, { states: ['password_change_required'] });
    if (denied) return denied;
    const { newPassword } = await readJson(request);
    const details = newPasswordProblems(newPassword);
    if (newPassword === MOCK_PASSWORD) {
      details.push('newPassword must be different from the temporary password');
    }
    if (details.length) return fail(400, 'validation_failed', 'Validation failed', details);
    const account = accountOf();
    account.mustChangePassword = false;
    session.state = account.enrolled ? 'mfa_pending' : 'mfa_enrollment';
    return ok(sessionView(), 'Password set. Continue with multi-factor authentication.');
  }),
];

/** The API's rules for a new account password, as validation details. */
function newPasswordProblems(password) {
  const value = String(password ?? '');
  if (value.length < 12) return ['newPassword must be longer than or equal to 12 characters'];
  if (value.length > 128) return ['newPassword must be shorter than or equal to 128 characters'];
  return [];
}
