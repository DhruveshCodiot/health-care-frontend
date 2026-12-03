import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

/**
 * Care templates the clinic authors: what an evaluation starts from when a patient's
 * complaint (body region + diagnosis family + flags) matches.
 *
 * A template is `{ id, code, name, description, status, version, matcher: { regions:
 * [{ code, view }], dxFamilies, chronicity, surgical }, measures, outcome, phases, codes,
 * documentation, owner, patients, versions, updatedAt }`. Region codes are the body-map codes
 * shared with the appointment pain map.
 *
 * Mock data for now: the endpoints are answered by the mock API until the backend ships them
 * (contract: docs/backend/care-templates.md).
 */
const BASE = ENDPOINTS.CARE_TEMPLATES;

export const templateService = {
  /** Every template of the organization (`status`, `search` optional). */
  list: (params) => apiClient.get(BASE, { params }),
  get: (id) => apiClient.get(`${BASE}/${id}`),
  /** `status: 'draft'` saves a draft; `'active'` publishes v1.0. */
  create: (payload) => apiClient.post(BASE, payload),
  /** `status: 'active'` publishes a new version (`bump`: 'minor' | 'major'). */
  update: (id, payload) => apiClient.put(`${BASE}/${id}`, payload),
  /** Archive a published template, or restore it: `status` = 'archived' | 'active'. */
  setStatus: (id, status) => apiClient.patch(`${BASE}/${id}/status`, { status }),
  /** Drafts only. */
  remove: (id) => apiClient.delete(`${BASE}/${id}`),
};
