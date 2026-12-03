import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';

export const notificationService = {
  /** @returns {Promise<{ data: Array<{ id, type, title, message, createdAt, read }>, meta: { unread: number } }>} */
  list: (params) => apiClient.get(ENDPOINTS.NOTIFICATIONS, { params }),
  markRead: (id) => apiClient.patch(`${ENDPOINTS.NOTIFICATIONS}/${id}/read`),
  markAllRead: () => apiClient.post(`${ENDPOINTS.NOTIFICATIONS}/read-all`),
};
