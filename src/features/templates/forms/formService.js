import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

/**
 * Dynamic forms the clinic builds (Google-Forms style). A form is stored as data:
 *
 * `{ id, title, description, status: 'draft' | 'published', fields: [{ id, order, type, label,
 * description, required, placeholder?, options?: [{ id, label, value, order }],
 * validation?: { min, max }, scale?: { min, max, minLabel, maxLabel } }], responseCount, owner,
 * updatedAt }`
 *
 * Mock data for now: the endpoints are answered by the mock API until the backend ships them
 * (contract: docs/backend/dynamic-forms.md).
 */
const BASE = ENDPOINTS.CARE_FORMS;

export const formService = {
  /** Every form of the organization (`status`, `search` optional). */
  list: (params) => apiClient.get(BASE, { params }),
  get: (id) => apiClient.get(`${BASE}/${id}`),
  create: (payload) => apiClient.post(BASE, payload),
  update: (id, payload) => apiClient.put(`${BASE}/${id}`, payload),
  remove: (id) => apiClient.delete(`${BASE}/${id}`),
};
