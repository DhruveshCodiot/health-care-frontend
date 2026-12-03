import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

export const reportService = {
  /**
   * Generate a report for a date range.
   * @param {{ type: string, from: string, to: string }} params `from`/`to` are `YYYY-MM-DD`
   * @returns {Promise<{ data: { type, title, from, to, granularity, summary, charts, table } }>}
   */
  getReport: ({ type, from, to }) =>
    apiClient.get(`${ENDPOINTS.REPORTS}/${type}`, { params: { from, to } }),
};
