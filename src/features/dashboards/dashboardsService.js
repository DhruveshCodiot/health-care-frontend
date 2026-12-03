import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

export const dashboardsService = {
  /**
   * @param {string} type one of DASHBOARD_TYPES
   * @param {object} [params] e.g. `{ doctorId }`, `{ patientId }`, `{ range }`
   */
  getDashboard: (type, params = {}) =>
    apiClient.get(`${ENDPOINTS.DASHBOARDS}/${type}`, { params: compactObject(params) }),
};
