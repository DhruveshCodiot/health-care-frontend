import { ROLE_PERMISSIONS } from '@/constants/roles';
import { db } from './db';
import { getAuthToken } from './utils';

const ACCESS_PREFIX = 'mock-access-';
const REFRESH_PREFIX = 'mock-refresh-';

export const issueTokens = (user) => ({
  accessToken: `${ACCESS_PREFIX}${user.id}.${Date.now()}`,
  refreshToken: `${REFRESH_PREFIX}${user.id}`,
  expiresIn: 3600,
});

export const userIdFromRefreshToken = (token) =>
  token?.startsWith(REFRESH_PREFIX) ? token.slice(REFRESH_PREFIX.length) : null;

/** Public user shape returned by the API (never includes credentials). */
export const toPublicUser = (user) => ({
  ...user,
  permissions: ROLE_PERMISSIONS[user.role] ?? [],
});

/** Resolve the signed-in user from the request's bearer token. */
export const getRequestUser = (request) => {
  const token = getAuthToken(request);
  if (!token?.startsWith(ACCESS_PREFIX)) return null;
  const userId = token.slice(ACCESS_PREFIX.length).split('.')[0];
  return db.users.find((user) => user.id === userId) ?? null;
};
