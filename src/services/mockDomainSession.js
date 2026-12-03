/**
 * Hospital data (patients, beds, billing, …) is still served by the in-browser mock API,
 * which identifies the caller with a mock bearer token. After sign-in the auth
 * layer sets the matching demo user here; nothing is persisted (memory only).
 * Remove this module once the backend serves the hospital data.
 */
let token = null;

export const mockDomainSession = {
  setUser(userId) {
    token = userId ? `mock-access-${userId}.session` : null;
  },
  clear() {
    token = null;
  },
  getToken() {
    return token;
  },
};
