import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';

export const invoiceService = createCrudService(ENDPOINTS.INVOICES);
export const paymentService = createCrudService(ENDPOINTS.PAYMENTS);

export const billingService = {
  /** KPI summary + revenue trend: { summary, revenueTrend, byDepartment, byPaymentMethod } */
  getOverview: (params) => apiClient.get(ENDPOINTS.BILLING, { params }),
  getInsuranceClaims: (params) => apiClient.get(`${ENDPOINTS.BILLING}/insurance`, { params }),
  getRefunds: (params) => apiClient.get(`${ENDPOINTS.BILLING}/refunds`, { params }),
  recordPayment: (invoiceId, payload) =>
    apiClient.post(`${ENDPOINTS.INVOICES}/${invoiceId}/payments`, payload),

  /** Open invoices (pending / partial / overdue) ordered by due date. */
  getOutstanding: (params) => apiClient.get(`${ENDPOINTS.BILLING}/outstanding`, { params }),
  /** `{ patients: [{ id, name, departmentId, ... }], departments: [{ id, name }] }` for billing forms/filters. */
  getLookups: () => apiClient.get(`${ENDPOINTS.BILLING}/lookups`),
  /** `{ today, month, refunds, failed }` each `{ amount, count }`. */
  getPaymentSummary: () => apiClient.get(`${ENDPOINTS.PAYMENTS}/summary`),
};
