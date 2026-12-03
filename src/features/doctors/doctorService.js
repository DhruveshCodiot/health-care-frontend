import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

const base = ENDPOINTS.DOCTORS;

export const doctorService = {
  ...createCrudService(base),
  getSchedule: (id, params) => apiClient.get(`${base}/${id}/schedule`, { params }),
  /** Paginated appointments for one doctor: { page, limit, search, status, from, to, sortBy, sortOrder } */
  getAppointments: (id, params = {}) =>
    apiClient.get(`${base}/${id}/appointments`, { params: compactObject(params) }),
  /** Paginated patients seen by (or assigned to) one doctor. */
  getPatients: (id, params = {}) =>
    apiClient.get(`${base}/${id}/patients`, { params: compactObject(params) }),
  /** Lightweight `{ id, name, departmentId }` list for selects. */
  getOptions: () => apiClient.get(base, { params: { limit: 100, fields: 'options' } }),
};
