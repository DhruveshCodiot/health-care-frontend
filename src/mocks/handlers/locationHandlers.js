import { http } from 'msw';
import { US_STATE_OPTIONS } from '@/features/tenants/tenantConstants';
import { PHONE_COUNTRY_IDS, phoneDigits, phoneProblem } from '@/utils/phone';
import { apiError, apiUrl, isAuthorized, latency, ok, unauthorized } from '../utils';

/**
 * Location lookups in the real API's paths and shapes (GET /countries, /countries/{code}/states,
 * .../states/{code}/cities). Only for tests and the offline mock-auth mode. Ids mirror the
 * backend's examples (US = 233, TX = 1407, Austin = 110981).
 */
export const COUNTRIES = [
  { id: 39, code: 'CA', iso3: 'CAN', name: 'Canada', phoneCode: '1', flag: '🇨🇦' },
  { id: 101, code: 'IN', iso3: 'IND', name: 'India', phoneCode: '91', flag: '🇮🇳' },
  { id: 232, code: 'GB', iso3: 'GBR', name: 'United Kingdom', phoneCode: '44', flag: '🇬🇧' },
  { id: 233, code: 'US', iso3: 'USA', name: 'United States', phoneCode: '1', flag: '🇺🇸' },
];

const stateName = (label) => label.replace(/\s*\([A-Z]{2}\)$/, '');
/** Every US code the clinic address accepts; TX keeps the backend's example id. */
export const US_STATES = US_STATE_OPTIONS.map((option, index) => ({
  id: option.value === 'TX' ? 1407 : 1450 + index,
  code: option.value,
  name: stateName(option.label),
  countryCode: 'US',
  type: ['PR', 'GU', 'VI', 'AS', 'MP'].includes(option.value) ? 'territory' : 'state',
}));

/** A few states of other countries (`[code, name, id]`). */
const OTHER_STATES = {
  CA: [
    ['BC', 'British Columbia', 2001],
    ['ON', 'Ontario', 2002],
    ['QC', 'Quebec', 2003],
  ],
  IN: [
    ['GJ', 'Gujarat', 4030],
    ['KA', 'Karnataka', 4026],
    ['MH', 'Maharashtra', 4008],
  ],
  GB: [
    ['ENG', 'England', 2336],
    ['SCT', 'Scotland', 2335],
  ],
};
export const ALL_STATES = [
  ...US_STATES,
  ...Object.entries(OTHER_STATES).flatMap(([countryCode, rows]) =>
    rows.map(([code, name, id]) => ({ id, code, name, countryCode, type: 'state' })),
  ),
];

/** `'<country>|<state>'` -> `[name, id?]` (Austin and Portland keep fixed ids). */
const CITY_NAMES = {
  'US|TX': [['Austin', 110981], ['Dallas'], ['El Paso'], ['Houston'], ['San Antonio']],
  'US|OR': [['Bend'], ['Eugene'], ['Portland', 120400], ['Salem']],
  'US|CA': [['Los Angeles'], ['Sacramento'], ['San Diego'], ['San Francisco']],
  'US|NY': [['Albany'], ['Buffalo'], ['New York City']],
  'US|WA': [['Seattle'], ['Spokane'], ['Tacoma']],
  'US|MA': [['Boston'], ['Cambridge'], ['Worcester']],
  'US|PA': [['Philadelphia'], ['Pittsburgh']],
  'US|AZ': [['Phoenix'], ['Tucson']],
  'IN|GJ': [['Ahmedabad', 57606], ['Surat'], ['Vadodara']],
  'IN|MH': [['Mumbai'], ['Pune']],
  'CA|ON': [['Ottawa'], ['Toronto']],
  'GB|ENG': [['London'], ['Manchester']],
};
export const CITIES = Object.entries(CITY_NAMES).flatMap(([key, names], keyIndex) => {
  const [countryCode, stateCode] = key.split('|');
  return names.map(([name, id], index) => ({
    id: id ?? 130000 + keyIndex * 100 + index,
    name,
    stateCode,
    countryCode,
    latitude: 0,
    longitude: 0,
  }));
});

/** Whether an address's ids exist and belong together (the API's 400 `invalid_location`). */
export const locationProblem = (address = {}) => {
  const { countryId, stateId, cityId } = address;
  const isSet = (value) => value !== undefined && value !== null;
  if ([countryId, stateId, cityId].some((value) => isSet(value) && !Number.isInteger(value)))
    return 'validation_failed';
  if (isSet(stateId) && !isSet(countryId)) return 'invalid_location';
  if (isSet(cityId) && !isSet(stateId)) return 'invalid_location';
  const country = isSet(countryId) && COUNTRIES.find((item) => item.id === countryId);
  if (isSet(countryId) && !country) return 'invalid_location';
  const state = isSet(stateId) && ALL_STATES.find((item) => item.id === stateId);
  if (isSet(stateId) && (!state || state.countryCode !== country.code)) return 'invalid_location';
  const city = isSet(cityId) && CITIES.find((item) => item.id === cityId);
  if (
    isSet(cityId) &&
    (!city || city.stateCode !== state.code || city.countryCode !== state.countryCode)
  )
    return 'invalid_location';
  return null;
};

const US_COUNTRY_ID = 233;
const ZIP = /^\d{5}(-\d{4})?$/;
const US_CODES = US_STATE_OPTIONS.map((option) => option.value);
const length = (value) => String(value ?? '').trim().length;

/**
 * State / postal code checks, as the API does them since 2026-11-27: US rules when there is no
 * `countryId` or it is the United States; otherwise a state code of 1-20 characters and a postal
 * code of 1-16. Returns 400 `details` (each starting with `prefix` + the field path).
 */
export const addressDetails = (address, prefix = '') => {
  if (!address) return [];
  const details = [];
  const add = (field, message) => details.push(`${prefix}profile.address.${field} ${message}`);
  const isSet = (value) => value !== undefined && value !== null;
  if (!length(address.line1)) add('line1', 'should not be empty');
  if (!length(address.city)) add('city', 'should not be empty');
  if (!isSet(address.countryId) || address.countryId === US_COUNTRY_ID) {
    if (!US_CODES.includes(String(address.state ?? '').toUpperCase()))
      add('state', `must be one of: ${US_CODES.join(', ')}`);
    if (!ZIP.test(address.postalCode ?? '')) add('postalCode', 'must be a 5 or 9 digit ZIP code');
  } else {
    if (length(address.state) < 1 || length(address.state) > 20)
      add('state', 'must be 1-20 characters');
    if (length(address.postalCode) < 1 || length(address.postalCode) > 16)
      add('postalCode', 'must be 1-16 characters');
  }
  return details;
};

/* ------------------------------------------------------------ phone numbers */

const PREFIXES = ['phone', 'fax'];
const dialCode = (countryId) => {
  const country = COUNTRIES.find((item) => item.id === countryId);
  return country ? `+${country.phoneCode}` : '';
};

/**
 * The API's phone checks for `phone` / `fax` (+ `phoneCountryId` / `faxCountryId`) in a body:
 * a 400 response, or null when fine. `pathPrefix` = 'profile.' for clinics.
 */
export const phoneError = (body = {}, pathPrefix = '') => {
  for (const prefix of PREFIXES) {
    const countryId = body[`${prefix}CountryId`];
    const raw = body[prefix];
    if (countryId === undefined && raw === undefined) continue;
    if (countryId !== undefined && countryId !== null && !Number.isInteger(countryId))
      return apiError(400, 'validation_failed', 'Validation failed', [
        `${pathPrefix}${prefix}CountryId must be a whole number`,
      ]);
    const digits = phoneDigits(raw);
    if (countryId !== undefined && countryId !== null && !digits)
      return apiError(400, 'invalid_phone', `A ${prefix} country was sent without a number`);
    if (countryId !== undefined && countryId !== null && !COUNTRIES.some((c) => c.id === countryId))
      return apiError(400, 'invalid_location', `${prefix}CountryId is not a known country`);
    const problem = digits ? phoneProblem(countryId ?? PHONE_COUNTRY_IDS.US, digits) : null;
    if (problem)
      return apiError(400, 'invalid_phone', `The ${prefix} number does not fit its country`);
  }
  return null;
};

/**
 * A body's phone / fax as stored: digits + country id (US when left out); `null` or an empty
 * value clears the number and its country; a left-out number keeps `previous`.
 */
export const storePhones = (body = {}, previous = {}) => {
  const stored = { ...body };
  PREFIXES.forEach((prefix) => {
    delete stored[`${prefix}CountryCode`];
    if (body[prefix] === undefined) {
      if (previous[prefix] !== undefined) {
        stored[prefix] = previous[prefix];
        stored[`${prefix}CountryId`] = previous[`${prefix}CountryId`];
      }
      return;
    }
    const digits = phoneDigits(body[prefix]);
    if (!digits) {
      delete stored[prefix];
      delete stored[`${prefix}CountryId`];
      return;
    }
    stored[prefix] = digits;
    stored[`${prefix}CountryId`] = body[`${prefix}CountryId`] ?? PHONE_COUNTRY_IDS.US;
  });
  return stored;
};

/** Stored phone / fax -> the API view: id + dial code + digits (old "+1…" values read as US). */
export const phonesView = (stored = {}) => {
  const view = { ...stored };
  PREFIXES.forEach((prefix) => {
    const raw = stored[prefix];
    if (!raw) {
      delete view[prefix];
      delete view[`${prefix}CountryId`];
      delete view[`${prefix}CountryCode`];
      return;
    }
    let digits = phoneDigits(raw);
    let countryId = stored[`${prefix}CountryId`];
    if (countryId === undefined && /^\s*\+1/.test(raw) && digits.length === 11) {
      countryId = PHONE_COUNTRY_IDS.US;
      digits = digits.slice(1);
    }
    view[prefix] = digits;
    view[`${prefix}CountryId`] = countryId ?? PHONE_COUNTRY_IDS.US;
    view[`${prefix}CountryCode`] = dialCode(view[`${prefix}CountryId`]);
  });
  return view;
};

/** 400 for a bad address id, as the API answers (null when fine). */
export const locationError = (address) => {
  const problem = locationProblem(address);
  if (problem === 'validation_failed')
    return apiError(400, 'validation_failed', 'Validation failed', [
      'profile.address.countryId must be a whole number',
    ]);
  if (problem)
    return apiError(
      400,
      'invalid_location',
      'The country, state or city does not exist or does not belong together',
    );
  return null;
};

const denied = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};
const matches = (search) => (item) =>
  !search || item.name.toLowerCase().includes(search.toLowerCase());

export const locationHandlers = [
  http.get(apiUrl('/countries'), async ({ request }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    const search = new URL(request.url).searchParams.get('search');
    return ok(COUNTRIES.filter(matches(search)));
  }),

  http.get(apiUrl('/countries/:countryCode/states'), async ({ request, params }) => {
    const blocked = await denied(request);
    if (blocked) return blocked;
    if (!COUNTRIES.some((item) => item.code === params.countryCode))
      return apiError(404, 'not_found', 'Country not found');
    const search = new URL(request.url).searchParams.get('search');
    const states = ALL_STATES.filter((item) => item.countryCode === params.countryCode);
    return ok(states.filter(matches(search)));
  }),

  http.get(
    apiUrl('/countries/:countryCode/states/:stateCode/cities'),
    async ({ request, params }) => {
      const blocked = await denied(request);
      if (blocked) return blocked;
      const known = ALL_STATES.some(
        (item) => item.countryCode === params.countryCode && item.code === params.stateCode,
      );
      if (!known) return apiError(404, 'not_found', 'State not found');
      const query = new URL(request.url).searchParams;
      const limit = Math.min(Number(query.get('limit') ?? 25), 200);
      const page = Math.max(Number(query.get('page') ?? 1), 1);
      const rows = CITIES.filter(
        (city) =>
          city.countryCode === params.countryCode &&
          city.stateCode === params.stateCode &&
          matches(query.get('search'))(city),
      ).sort((a, b) => a.name.localeCompare(b.name));
      return ok(rows.slice((page - 1) * limit, page * limit), {
        meta: {
          page,
          limit,
          total: rows.length,
          totalPages: Math.max(Math.ceil(rows.length / limit), 1),
        },
      });
    },
  ),
];
