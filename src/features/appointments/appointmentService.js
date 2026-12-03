import apiClient from '@/services/apiClient';
import { createCrudService } from '@/services/crudService';
import { ENDPOINTS } from '@/config/api.config';

const base = ENDPOINTS.APPOINTMENTS;

export const appointmentService = {
  ...createCrudService(base),
  /** Appointments for a calendar range: { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', ...filters } */
  getCalendar: (params) => apiClient.get(`${base}/calendar`, { params }),
  updateStatus: (id, status) => apiClient.patch(`${base}/${id}/status`, { status }),
};
