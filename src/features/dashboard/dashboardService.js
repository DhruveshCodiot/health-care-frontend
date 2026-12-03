import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

export const dashboardService = {
  /**
   * @returns {Promise<{ data: { stats, admissionsTrend, bedOccupancy, upcomingAppointments, recentActivity, billingSummary } }>}
   */
  getOverview: (params) => apiClient.get(ENDPOINTS.DASHBOARD, { params }),

  /** @param {'7d'|'30d'|'90d'|'1y'} range */
  getAdmissionsTrend: (range) =>
    apiClient.get(ENDPOINTS.DASHBOARD_ADMISSIONS, { params: { range } }),
};
