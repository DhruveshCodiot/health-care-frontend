import apiClient from './apiClient';
import { compactObject } from '@/utils/helpers';

/**
 * Standard REST resource service. Feature services spread this and add custom calls:
 *
 *   export const patientService = {
 *     ...createCrudService(ENDPOINTS.PATIENTS),
 *     getHistory: (id) => apiClient.get(`${ENDPOINTS.PATIENTS}/${id}/history`),
 *   };
 *
 * Every method resolves to the backend envelope `{ success, message, data, meta }`.
 */
export const createCrudService = (endpoint) => ({
  list: (params = {}, config = {}) =>
    apiClient.get(endpoint, { ...config, params: compactObject(params) }),
  getById: (id, config = {}) => apiClient.get(`${endpoint}/${id}`, config),
  create: (payload) => apiClient.post(endpoint, payload),
  update: (id, payload) => apiClient.put(`${endpoint}/${id}`, payload),
  patch: (id, payload) => apiClient.patch(`${endpoint}/${id}`, payload),
  remove: (id) => apiClient.delete(`${endpoint}/${id}`),
});
