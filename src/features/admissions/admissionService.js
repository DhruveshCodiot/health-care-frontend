import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

const base = ENDPOINTS.ADMISSIONS;

export const admissionService = {
  ...createCrudService(base),
  /** Census KPIs: current inpatients, admissions/discharges today, average length of stay. */
  getSummary: () => apiClient.get(`${base}/summary`),
  /** Patients eligible for admission, doctors and bedded departments for the admission forms. */
  getLookups: () => apiClient.get(`${base}/lookups`),
  listTransfers: (params = {}) =>
    apiClient.get(`${base}/transfers`, { params: compactObject(params) }),
  discharge: (id, payload) => apiClient.post(`${base}/${id}/discharge`, payload),
  transfer: (id, payload) => apiClient.post(`${base}/${id}/transfer`, payload),
};
