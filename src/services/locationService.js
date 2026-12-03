import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

const base = ENDPOINTS.COUNTRIES;
const segment = (code) => encodeURIComponent(code);

/** Countries and states rarely change: one request each per session (a failure is retried). */
const cache = new Map();
const cached = (key, load) => {
  if (!cache.has(key)) {
    cache.set(
      key,
      load().catch((error) => {
        cache.delete(key);
        throw error;
      }),
    );
  }
  return cache.get(key);
};

/**
 * Location lookups (any signed-in user, no organization needed). Ids stay the same when the
 * data is re-imported, so they are safe to store on addresses.
 * - countries `[{ id, code, name, iso3, phoneCode, flag }]`
 * - states `[{ id, code, name, countryCode, type }]`
 * - cities `[{ id, name, stateCode, countryCode, latitude, longitude }]` (paged, searchable)
 */
export const locationService = {
  listCountries: () =>
    cached('countries', () => apiClient.get(base).then((res) => res?.data ?? [])),

  listStates: (countryCode) =>
    cached(`states:${countryCode}`, () =>
      apiClient.get(`${base}/${segment(countryCode)}/states`).then((res) => res?.data ?? []),
    ),

  /** Cities of a state, by name; `search` narrows them. 404 for an unknown country / state. */
  searchCities: (countryCode, stateCode, { search, limit = 20, signal } = {}) =>
    apiClient
      .get(`${base}/${segment(countryCode)}/states/${segment(stateCode)}/cities`, {
        params: { limit, ...(search ? { search } : {}) },
        signal,
      })
      .then((res) => res?.data ?? []),

  /**
   * Ids for an address (`countryId`, `stateId`, `cityId`), following the API's rules: a state id
   * needs the country id, a city id needs the state id. The country is given by id (or code),
   * the state by its code. Missing data or a failed lookup leaves the ids it can't confirm out
   * (they are optional), so saving never fails because of a lookup.
   */
  resolveAddressIds: async ({ countryId, countryCode, stateCode, cityId }) => {
    // The chosen country's id is always sent when known: without it the API applies the US
    // rules to the state and postal code, so a non-US clinic would fail to save.
    const ids = countryId ? { countryId: Number(countryId) } : {};
    try {
      const country = (await locationService.listCountries()).find((item) =>
        countryId ? item.id === Number(countryId) : item.code === countryCode,
      );
      if (!country) return ids;
      ids.countryId = country.id;
      if (!stateCode) return ids;
      const state = (await locationService.listStates(country.code)).find(
        (item) => item.code === stateCode,
      );
      if (!state) return ids;
      ids.stateId = state.id;
      if (cityId !== '' && cityId !== null && cityId !== undefined) ids.cityId = Number(cityId);
      return ids;
    } catch {
      return ids;
    }
  },

  /** Tests only. */
  clearCache: () => cache.clear(),
};
