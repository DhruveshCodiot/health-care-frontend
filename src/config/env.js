/**
 * Centralised, read-only access to build-time environment variables.
 * Never read `import.meta.env` anywhere else in the codebase.
 *
 * NOTE: every VITE_* variable is embedded in the client bundle. Never put secrets here.
 */
const env = import.meta.env;

export const ENV = Object.freeze({
  appEnv: env.VITE_APP_ENV ?? env.MODE ?? 'development',
  appName: env.VITE_APP_NAME ?? 'MediCare HMS',
  /** The project API. Relative = same-site via the dev proxy / production reverse proxy. */
  apiBaseUrl: env.VITE_API_BASE_URL ?? '/api/v1',
  apiTimeout: Number(env.VITE_API_TIMEOUT ?? 30000),
  enableMockApi: env.VITE_ENABLE_MOCK_API === 'true',
  /** 'required' encrypts every request body (secure channel); 'off' sends plain JSON. */
  apiEncryption: env.VITE_API_ENCRYPTION ?? 'required',
  /** Answer sign-in / session calls from the in-browser mock (offline development / tests). */
  mockAuth: env.VITE_MOCK_AUTH === 'true',
  /** Dev API inspector: decrypted calls in the console + Network tab mirror. Never in production. */
  apiDebug: env.VITE_API_DEBUG === 'true' && env.VITE_APP_ENV !== 'production',
  isDevelopment: (env.VITE_APP_ENV ?? env.MODE) === 'development',
  isStaging: env.VITE_APP_ENV === 'staging',
  isProduction: env.VITE_APP_ENV === 'production',
  isTest: env.MODE === 'test',
});

if (ENV.isProduction && ENV.enableMockApi) {
  console.error('[env] Mock API must never be enabled in production builds.');
}
