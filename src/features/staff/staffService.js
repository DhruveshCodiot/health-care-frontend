import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';

const base = ENDPOINTS.STAFF;

/** Largest page the API serves; used for CSV export of the full filtered result. */
export const STAFF_EXPORT_LIMIT = 200;

export const staffService = {
  ...createCrudService(base),
  /** Headcount aggregates: `{ total, active, onDuty, onLeave, departments, currentShift }` */
  getStats: () => apiClient.get(`${base}/stats`),
};
