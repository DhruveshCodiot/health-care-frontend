import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

const base = ENDPOINTS.DEPARTMENTS;

export const departmentService = {
  ...createCrudService(base),
  getStats: (id) => apiClient.get(`${base}/${id}/stats`),
  getDoctors: (id) => apiClient.get(`${base}/${id}/doctors`),
  getBeds: (id) => apiClient.get(`${base}/${id}/beds`),
  /** Paginated patients: { page, limit, search, status, sortBy, sortOrder } */
  getPatients: (id, params = {}) =>
    apiClient.get(`${base}/${id}/patients`, { params: compactObject(params) }),
  /** `{ id, name }` list for selects. */
  getOptions: () => apiClient.get(base, { params: { limit: 100, fields: 'options' } }),
};
