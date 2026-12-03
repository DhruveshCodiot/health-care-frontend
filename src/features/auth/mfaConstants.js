/**
 * Hint shown only with the offline auth mock (VITE_MOCK_AUTH=true); never accepted by
 * the real API. Read from the statically replaced variable so production builds drop it.
 */
export const MFA_MOCK_CODE = import.meta.env.VITE_MOCK_AUTH === 'true' ? '123456' : null;

/** Authenticator apps suggested on the setup screen (any TOTP app works). */
export const AUTHENTICATOR_APPS = Object.freeze([
  'Google Authenticator',
  'Microsoft Authenticator',
  '1Password',
  'Authy',
]);

/** "JBSWY3DPEHPK3PXP" -> "JBSW Y3DP EHPK 3PXP" (easier to type by hand). */
export const formatSecret = (secret = '') => secret.replace(/(.{4})/g, '$1 ').trim();
