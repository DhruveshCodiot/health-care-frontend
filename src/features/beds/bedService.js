import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

const base = ENDPOINTS.BEDS;

export const bedService = {
  list: (params = {}) => apiClient.get(base, { params: compactObject(params) }),
  getById: (id) => apiClient.get(`${base}/${id}`),
  /** Totals per status plus per-ward occupancy. */
  summary: () => apiClient.get(`${base}/summary`),
  /** Housekeeping / operational status change (cleaning, maintenance, reserved, available). */
  updateStatus: (id, payload) => apiClient.patch(`${base}/${id}/status`, payload),
  /** Allocate a free bed to a patient; creates the admission. */
  assign: (id, payload) => apiClient.post(`${base}/${id}/assign`, payload),
};
