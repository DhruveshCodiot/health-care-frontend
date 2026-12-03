import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';
import { LAB_STATUS } from '@/constants/status';

const base = ENDPOINTS.LABORATORY;
const ordersBase = `${base}/orders`;

export const laboratoryService = {
  /** KPIs plus report series (`daily`, `byStatus`, `byCategory`). */
  getSummary: (params = {}) => apiClient.get(`${base}/summary`, { params }),
  /** Patients and doctors for the order form. */
  getLookups: () => apiClient.get(`${base}/lookups`),

  tests: createCrudService(`${base}/tests`),

  orders: {
    ...createCrudService(ordersBase),
    startProcessing: (id) =>
      apiClient.patch(`${ordersBase}/${id}/status`, { status: LAB_STATUS.PROCESSING }),
    submitResult: (id, payload) => apiClient.post(`${ordersBase}/${id}/result`, payload),
    cancel: (id, payload = {}) => apiClient.post(`${ordersBase}/${id}/cancel`, payload),
  },
};
