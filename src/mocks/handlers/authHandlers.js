import { http } from 'msw';
import { ROLES } from '@/constants/roles';
import { db } from '../db';
import { DEMO_PASSWORD } from '../data/users';
import { getRequestUser, toPublicUser } from '../session';
import { apiUrl, fail, latency, nextId, ok, unauthorized, validationError } from '../utils';

/**
 * Mock-only account endpoints (signup, change password). Sign-in, MFA, the session, devices
 * and forgot / reset password belong to the backend API (see src/mocks/auth for its offline mock).
 */

/** Passwords for accounts created via the mock signup (kept in memory only). */
const signupPasswords = new Map();

const passwordMatches = (user, password) =>
  (signupPasswords.get(user.id) ?? DEMO_PASSWORD) === password;

export const authHandlers = [
  http.post(apiUrl('/auth/signup'), async ({ request }) => {
    await latency();
    const payload = await request.json();
    if (db.users.some((user) => user.email.toLowerCase() === payload.email?.toLowerCase())) {
      return fail(409, 'Account already exists', [
        { field: 'email', message: 'An account with this email already exists' },
      ]);
    }
    const user = {
      id: nextId(db.users, 'USR-', 0),
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: payload.email,
      phone: payload.phone,
      organization: payload.organization,
      role: ROLES.RECEPTIONIST,
      department: 'Front Desk',
      title: 'Staff',
      status: 'active',
      avatar: null,
    };
    db.users.push(user);
    signupPasswords.set(user.id, payload.password);
    return ok(toPublicUser(user), { status: 201, message: 'Account created successfully' });
  }),

  http.post(apiUrl('/auth/change-password'), async ({ request }) => {
    await latency();
    const user = getRequestUser(request);
    if (!user) return unauthorized();
    const { currentPassword, newPassword } = await request.json();
    if (!passwordMatches(user, currentPassword)) {
      return validationError([
        { field: 'currentPassword', message: 'Current password is incorrect' },
      ]);
    }
    signupPasswords.set(user.id, newPassword);
    return ok(null, { message: 'Password updated successfully' });
  }),
];
