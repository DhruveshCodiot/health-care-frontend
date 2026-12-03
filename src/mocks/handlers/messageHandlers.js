import { http } from 'msw';
import {
  appendMessage,
  createConversation,
  getDirectory,
  getUserConversations,
  toConversationSummary,
  unreadCount,
  visibleMessages,
} from '../data/messages';
import { getRequestUser } from '../session';
import { apiUrl, latency, notFound, ok, unauthorized, validationError } from '../utils';

const MAX_LENGTH = 2000;

const withUser = (handler) => async (info) => {
  await latency();
  const user = getRequestUser(info.request);
  if (!user) return unauthorized();
  return handler({ ...info, user });
};

const findConversation = (user, id) => getUserConversations(user).find((item) => item.id === id);

const sortByRecent = (items) =>
  [...items].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));

export const messageHandlers = [
  http.get(
    apiUrl('/messages/contacts'),
    withUser(({ request }) => {
      const term = new URL(request.url).searchParams.get('search')?.trim().toLowerCase();
      const contacts = getDirectory().filter(
        (contact) =>
          !term ||
          [contact.name, contact.department, contact.title].some((value) =>
            value?.toLowerCase().includes(term),
          ),
      );
      return ok(contacts.slice(0, 50));
    }),
  ),

  http.get(
    apiUrl('/messages/conversations'),
    withUser(({ request, user }) => {
      const term = new URL(request.url).searchParams.get('search')?.trim().toLowerCase();
      const conversations = getUserConversations(user);
      const summaries = sortByRecent(conversations.map(toConversationSummary)).filter(
        (summary) =>
          !term ||
          summary.participant.name.toLowerCase().includes(term) ||
          summary.lastMessage?.body.toLowerCase().includes(term),
      );
      const unread = conversations.reduce(
        (total, conversation) => total + unreadCount(conversation),
        0,
      );
      return ok(summaries, { meta: { total: summaries.length, unread } });
    }),
  ),

  http.post(
    apiUrl('/messages/conversations'),
    withUser(async ({ request, user }) => {
      const { participantId } = await request.json();
      const contact = getDirectory().find((item) => item.id === participantId);
      if (!contact)
        return validationError([
          { field: 'participantId', message: 'Choose a colleague to message' },
        ]);
      const existing = getUserConversations(user).find(
        (item) => item.participant.id === participantId,
      );
      const conversation = existing ?? createConversation(user, contact);
      return ok(toConversationSummary(conversation), { status: existing ? 200 : 201 });
    }),
  ),

  http.get(
    apiUrl('/messages/conversations/:id'),
    withUser(({ params, user }) => {
      const conversation = findConversation(user, params.id);
      if (!conversation) return notFound('Conversation');
      return ok({
        ...toConversationSummary(conversation),
        messages: visibleMessages(conversation),
      });
    }),
  ),

  http.post(
    apiUrl('/messages/conversations/:id/read'),
    withUser(({ params, user }) => {
      const conversation = findConversation(user, params.id);
      if (!conversation) return notFound('Conversation');
      conversation.readAt = new Date().toISOString();
      return ok({ id: conversation.id, unread: 0 });
    }),
  ),

  http.post(
    apiUrl('/messages/conversations/:id/messages'),
    withUser(async ({ params, request, user }) => {
      const conversation = findConversation(user, params.id);
      if (!conversation) return notFound('Conversation');
      const body = String((await request.json()).body ?? '').trim();
      if (!body) return validationError([{ field: 'body', message: 'Message cannot be empty' }]);
      if (body.length > MAX_LENGTH) {
        return validationError([
          { field: 'body', message: `Message must be at most ${MAX_LENGTH} characters` },
        ]);
      }
      return ok(appendMessage(conversation, body), { status: 201, message: 'Message sent' });
    }),
  ),
];
