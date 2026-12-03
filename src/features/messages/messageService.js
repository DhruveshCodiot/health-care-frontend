import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { compactObject } from '@/utils/helpers';

const base = `${ENDPOINTS.MESSAGES}/conversations`;

export const messageService = {
  /** @returns {Promise<{ data: Array<ConversationSummary>, meta: { unread: number } }>} */
  listConversations: (params = {}) => apiClient.get(base, { params: compactObject(params) }),
  /** @returns {Promise<{ data: ConversationSummary & { messages: Array<Message> } }>} */
  getConversation: (id) => apiClient.get(`${base}/${id}`),
  /** Open (or reuse) a conversation with a colleague. */
  startConversation: (participantId) => apiClient.post(base, { participantId }),
  markRead: (id) => apiClient.post(`${base}/${id}/read`),
  sendMessage: (id, body) => apiClient.post(`${base}/${id}/messages`, { body }),
  listContacts: (params = {}) =>
    apiClient.get(`${ENDPOINTS.MESSAGES}/contacts`, { params: compactObject(params) }),
};
