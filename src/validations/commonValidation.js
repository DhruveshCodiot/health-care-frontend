import * as Yup from 'yup';

/**
 * Reusable field rules. Feature schemas compose these instead of redefining them,
 * so a rule (e.g. phone format) changes in exactly one place.
 */
export const PATTERNS = Object.freeze({
  PHONE: /^\+?[0-9\s\-().]{7,20}$/,
  NAME: /^[A-Za-z][A-Za-z\s.'-]*$/,
  PASSWORD_UPPER: /[A-Z]/,
  PASSWORD_LOWER: /[a-z]/,
  PASSWORD_NUMBER: /[0-9]/,
  PASSWORD_SPECIAL: /[^A-Za-z0-9]/,
  POSTAL_CODE: /^[A-Za-z0-9\s-]{3,10}$/,
});

export const PASSWORD_MIN_LENGTH = 8;

export const requiredString = (label, max = 255) =>
  Yup.string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .required(`${label} is required`);

export const optionalString = (label, max = 255) =>
  Yup.string().trim().max(max, `${label} must be at most ${max} characters`);

export const nameRule = (label) =>
  requiredString(label, 50)
    .min(2, `${label} must be at least 2 characters`)
    .matches(PATTERNS.NAME, `${label} contains invalid characters`);

export const emailRule = (label = 'Email') =>
  Yup.string().trim().email('Enter a valid email').max(254).required(`${label} is required`);

export const optionalEmailRule = () => Yup.string().trim().email('Enter a valid email').max(254);

export const phoneRule = (label = 'Phone') =>
  Yup.string()
    .trim()
    .matches(PATTERNS.PHONE, 'Enter a valid phone number')
    .required(`${label} is required`);

export const optionalPhoneRule = () =>
  Yup.string()
    .trim()
    .matches(PATTERNS.PHONE, { message: 'Enter a valid phone number', excludeEmptyString: true });

/** Login only checks presence and length - strength rules apply when a password is set. */
export const basicPasswordRule = () =>
  Yup.string()
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .required('Password is required');

export const strongPasswordRule = (label = 'Password') =>
  Yup.string()
    .required(`${label} is required`)
    .min(PASSWORD_MIN_LENGTH, `${label} must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(128, `${label} must be at most 128 characters`)
    .matches(PATTERNS.PASSWORD_UPPER, `${label} must contain an uppercase letter`)
    .matches(PATTERNS.PASSWORD_LOWER, `${label} must contain a lowercase letter`)
    .matches(PATTERNS.PASSWORD_NUMBER, `${label} must contain a number`)
    .matches(PATTERNS.PASSWORD_SPECIAL, `${label} must contain a special character`);

/** Minimum length the API enforces for account passwords (reset, first sign-in). */
export const ACCOUNT_PASSWORD_MIN_LENGTH = 12;

/**
 * An account password as the API checks it: 12-128 characters. The API also rejects
 * passwords containing the user's name or email; that error comes back as a field error.
 */
export const accountPasswordRule = (label = 'New password') =>
  Yup.string()
    .required(`${label} is required`)
    .min(
      ACCOUNT_PASSWORD_MIN_LENGTH,
      `${label} must be at least ${ACCOUNT_PASSWORD_MIN_LENGTH} characters`,
    )
    .max(128, `${label} must be at most 128 characters`);

export const confirmPasswordRule = (ref = 'password') =>
  Yup.string()
    .oneOf([Yup.ref(ref)], 'Passwords must match')
    .required('Please confirm your password');

export const requiredSelect = (label) => Yup.string().required(`${label} is required`);

export const requiredDate = (label) =>
  Yup.date().typeError(`Enter a valid ${label.toLowerCase()}`).required(`${label} is required`);

export const pastDateRule = (label) =>
  requiredDate(label).max(new Date(), `${label} cannot be in the future`);

export const futureOrTodayRule = (label) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return requiredDate(label).min(today, `${label} cannot be in the past`);
};

export const positiveNumber = (label) =>
  Yup.number()
    .typeError(`${label} must be a number`)
    .min(0, `${label} cannot be negative`)
    .required(`${label} is required`);

export const integerRange = (label, min, max) =>
  Yup.number()
    .typeError(`${label} must be a number`)
    .integer(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`)
    .required(`${label} is required`);

/** Evaluate password strength for the meter shown on signup/reset forms (0-4). */
export const getPasswordStrength = (password = '') => {
  const checks = [
    password.length >= PASSWORD_MIN_LENGTH,
    PATTERNS.PASSWORD_UPPER.test(password) && PATTERNS.PASSWORD_LOWER.test(password),
    PATTERNS.PASSWORD_NUMBER.test(password),
    PATTERNS.PASSWORD_SPECIAL.test(password),
  ];
  const score = checks.filter(Boolean).length;
  const labels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score] };
};
