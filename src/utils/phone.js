/**
 * US phone numbers as the API stores them (`+1XXXXXXXXXX`). "(503) 555-0142",
 * "503.555.0142" and "+1 503 555 0142" all become "+15035550142". Anything that isn't a
 * 10-digit US number is returned trimmed, so the API can explain what's wrong.
 */
export const toUsPhone = (value) => {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const digits = text.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return text;
};

/** "+15035550142" -> "(503) 555-0142"; other values unchanged. */
export const formatUsPhone = (value) => {
  const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(String(value ?? ''));
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : (value ?? '');
};

/* ------------------------------------------------- international numbers (API since 2026-11-27) */

/**
 * The API takes a phone as `phoneCountryId` (id from GET /countries) + the number without its
 * country code, and returns `phoneCountryId`, `phoneCountryCode` ("+91") and the digits. These ids
 * stay the same when the location data is re-imported.
 */
export const PHONE_COUNTRY_IDS = Object.freeze({ US: 233, CA: 39, IN: 101 });

/** "(512) 555-0100" -> "5125550100" (spaces, dashes, brackets, dots removed). */
export const phoneDigits = (value) => String(value ?? '').replace(/\D/g, '');

/** Why a number doesn't fit its country (the API's rules), or null. Empty = no number = fine. */
export const phoneProblem = (countryId, value) => {
  const digits = phoneDigits(value);
  if (!digits) return null;
  const id = Number(countryId) || PHONE_COUNTRY_IDS.US;
  if (id === PHONE_COUNTRY_IDS.US || id === PHONE_COUNTRY_IDS.CA)
    return digits.length === 10 ? null : 'Enter a 10-digit number';
  if (id === PHONE_COUNTRY_IDS.IN)
    return /^[6-9]\d{9}$/.test(digits) ? null : 'Enter a 10-digit mobile number starting with 6-9';
  return digits.length >= 4 && digits.length <= 14 ? null : 'Enter 4 to 14 digits';
};

/** "+1" + "5125550100" -> "+1 (512) 555-0100"; "+91" + "9876543210" -> "+91 98765 43210". */
export const formatPhone = (countryCode, number) => {
  const digits = phoneDigits(number);
  if (!digits) return '';
  let local = digits;
  if (countryCode === '+1' && digits.length === 10)
    local = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  else if (countryCode === '+91' && digits.length === 10)
    local = `${digits.slice(0, 5)} ${digits.slice(5)}`;
  return countryCode ? `${countryCode} ${local}` : local;
};

/**
 * A phone from an API view (`{ phoneCountryId, phoneCountryCode, phone }`), also reading the old
 * "+15125550100" form: `{ countryId, countryCode, number, display }` (number = digits).
 */
export const readPhone = (source = {}, prefix = 'phone') => {
  const raw = source?.[prefix] ?? '';
  let countryId = source?.[`${prefix}CountryId`] ?? null;
  let countryCode = source?.[`${prefix}CountryCode`] ?? '';
  let number = phoneDigits(raw);
  // old form: "+15125550100" or "+1 512 555 0100"
  if (!countryCode && /^\s*\+1/.test(String(raw)) && number.length === 11) {
    countryId = PHONE_COUNTRY_IDS.US;
    countryCode = '+1';
    number = number.slice(1);
  }
  return { countryId, countryCode, number, display: formatPhone(countryCode, number) };
};

/**
 * Request fields for a phone: `{ phoneCountryId, phone }` (digits), nothing when empty, or
 * `{ phone: null }` when `clear` (an edit that removes the number). `prefix` = 'fax' for a fax.
 */
export const toPhonePayload = (countryId, value, { clear = false, prefix = 'phone' } = {}) => {
  const digits = phoneDigits(value);
  if (!digits) return clear ? { [prefix]: null } : {};
  return { [`${prefix}CountryId`]: Number(countryId) || PHONE_COUNTRY_IDS.US, [prefix]: digits };
};
