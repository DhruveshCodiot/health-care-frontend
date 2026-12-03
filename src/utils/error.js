import { MESSAGES } from '@/constants/messages';

const STATUS_MESSAGES = {
  400: MESSAGES.VALIDATION_ERROR,
  401: MESSAGES.UNAUTHORIZED,
  403: MESSAGES.FORBIDDEN,
  404: MESSAGES.NOT_FOUND,
  409: MESSAGES.CONFLICT,
  422: MESSAGES.VALIDATION_ERROR,
  429: MESSAGES.RATE_LIMITED,
  500: MESSAGES.SERVER_ERROR,
  502: MESSAGES.SERVER_ERROR,
  503: MESSAGES.SERVICE_UNAVAILABLE,
  504: MESSAGES.TIMEOUT_ERROR,
};

/** Status codes whose backend `message` is written for end users and safe to display. */
const SAFE_MESSAGE_STATUSES = new Set([400, 401, 404, 409, 422]);

/**
 * Normalised error shape used everywhere in the UI.
 * `code` is the API's stable `error.code` when it sends one (e.g. `invalid_credentials`).
 * @typedef {{ status: number|null, code: string, message: string, fieldErrors: Record<string,string>, details?: string[], correlationId?: string|null }} AppError
 */

/** Convert `[{ field, message }]` into `{ field: message }`. */
export const toFieldErrors = (errors) => {
  if (!Array.isArray(errors)) return {};
  return errors.reduce((acc, { field, message }) => {
    if (field && message && !acc[field]) acc[field] = message;
    return acc;
  }, {});
};

/**
 * Validation details such as "email must be an email" -> `{ email: "email must be an email" }`.
 * Array rules read "each value in permissions must be ..." -> `permissions`.
 */
const detailsToFieldErrors = (details = []) =>
  details.reduce((fields, detail) => {
    const text = String(detail).replace(/^each value in /, '');
    const [field] = text.split(' ');
    if (field && !fields[field]) fields[field] = detail;
    return fields;
  }, {});

/** Already-normalised errors pass straight through. */
export const isAppError = (error) =>
  Boolean(error && typeof error === 'object' && 'code' in error && 'fieldErrors' in error);

/**
 * Build an AppError from an HTTP error response. Understands the API's
 * `{ error: { code, message, details, correlationId } }` body and the mock API's
 * `{ message, errors: [{ field, message }] }` body. 5xx internals are never shown.
 */
export const fromErrorResponse = ({ status, body, requestId }) => {
  if (body?.error) {
    const { code, message, details, correlationId } = body.error;
    const reference = correlationId ?? requestId ?? null;
    const validationDetails = status === 400 && Array.isArray(details) ? details : [];
    let text =
      typeof message === 'string' ? message : (STATUS_MESSAGES[status] ?? MESSAGES.GENERIC_ERROR);
    if (code === 'rate_limited') text = 'Too many attempts. Please wait a minute and try again.';
    if (status >= 500)
      text = `${MESSAGES.GENERIC_ERROR}${reference ? ` Reference: ${reference}` : ''}`;
    return {
      status,
      code: code ?? `http_${status}`,
      message: text,
      fieldErrors: detailsToFieldErrors(validationDetails),
      details: validationDetails,
      correlationId: reference,
    };
  }

  const data = body ?? {};
  const fieldErrors = toFieldErrors(data.errors);
  const safeBackendMessage =
    SAFE_MESSAGE_STATUSES.has(status) && typeof data.message === 'string' ? data.message : null;
  const message =
    Object.keys(fieldErrors).length > 0
      ? MESSAGES.VALIDATION_ERROR
      : (safeBackendMessage ?? STATUS_MESSAGES[status] ?? MESSAGES.GENERIC_ERROR);
  return {
    status,
    code: `HTTP_${status}`,
    message,
    fieldErrors,
    details: [],
    correlationId: requestId ?? null,
  };
};

/**
 * Turn any thrown value (Axios error, Error, string) into an AppError with a
 * user-friendly message. Raw server internals are never exposed.
 * @returns {AppError}
 */
export const normalizeError = (error) => {
  if (isAppError(error)) return error;

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return { status: null, code: 'TIMEOUT', message: MESSAGES.TIMEOUT_ERROR, fieldErrors: {} };
  }

  if (error?.isAxiosError && !error.response) {
    if (error.code === 'ERR_CANCELED') {
      return { status: null, code: 'CANCELLED', message: '', fieldErrors: {} };
    }
    return { status: null, code: 'NETWORK', message: MESSAGES.NETWORK_ERROR, fieldErrors: {} };
  }

  const status = error?.response?.status ?? null;
  if (status) {
    return fromErrorResponse({
      status,
      body: error.response.data,
      requestId: error.response.headers?.['x-request-id'],
    });
  }

  return { status: null, code: 'UNKNOWN', message: MESSAGES.GENERIC_ERROR, fieldErrors: {} };
};

export const getErrorMessage = (error) => normalizeError(error).message;

/**
 * Push API field errors into a Formik form.
 * @param {AppError|unknown} error
 * @param {{ setErrors: Function, setStatus?: Function }} helpers Formik helpers
 * @param {Record<string, string>} [fieldMap] API field -> form field (e.g. `fullName` -> `name`)
 */
export const applyApiErrorsToForm = (error, { setErrors, setStatus }, fieldMap = {}) => {
  const appError = normalizeError(error);
  const fieldErrors = Object.fromEntries(
    Object.entries(appError.fieldErrors).map(([field, message]) => [
      fieldMap[field] ?? field,
      message,
    ]),
  );
  if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
  setStatus?.({ error: appError.message });
  return appError;
};
