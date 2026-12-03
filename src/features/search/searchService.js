import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

export const searchService = {
  /** @returns {Promise<{ data: { patients, doctors, appointments, departments, invoices } }>} */
  globalSearch: (query, config) =>
    apiClient.get(ENDPOINTS.SEARCH, { ...config, params: { q: query } }),
};
