import { formatDate, formatTime, isSameDay } from '@/utils/formatDate';

export const MESSAGE_MAX_LENGTH = 2000;
export const THREAD_POLL_MS = 5_000;
export const LIST_POLL_MS = 15_000;

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Today" / "Yesterday" / "Mon, 12 Oct 2026" separator label. */
export const getDayLabel = (iso, now = new Date()) => {
  if (isSameDay(iso, now)) return 'Today';
  if (isSameDay(iso, new Date(now.getTime() - DAY_MS))) return 'Yesterday';
  return `${formatDate(iso, 'weekday')}, ${formatDate(iso)}`;
};

/**
 * Group messages by day and mark runs from the same sender, so the thread can render
 * day separators and tighten spacing between consecutive bubbles.
 * @returns {Array<{ key: string, label: string, messages: Array<object & { grouped: boolean }> }>}
 */
export const groupMessagesByDay = (messages = []) =>
  messages.reduce((days, message, index) => {
    const label = getDayLabel(message.createdAt);
    let day = days[days.length - 1];
    if (!day || day.label !== label) {
      day = { key: `${label}-${message.id}`, label, messages: [] };
      days.push(day);
    }
    const previous = messages[index - 1];
    const grouped =
      Boolean(previous) &&
      previous.fromMe === message.fromMe &&
      isSameDay(previous.createdAt, message.createdAt) &&
      new Date(message.createdAt) - new Date(previous.createdAt) < 5 * 60 * 1000;
    day.messages.push({ ...message, grouped });
    return days;
  }, []);

export const formatMessageTime = (iso) => formatTime(iso);

/** Preview line for the conversation list ("You: …" for own messages). */
export const getPreview = (lastMessage) => {
  if (!lastMessage) return 'No messages yet';
  return lastMessage.fromMe ? `You: ${lastMessage.body}` : lastMessage.body;
};

export const getPresenceLabel = (participant) =>
  [participant.online ? 'Online' : 'Offline', participant.title ?? participant.department]
    .filter(Boolean)
    .join(' · ');

/** Optimistic message shown while a send request is in flight. */
export const createPendingMessage = (conversationId, body) => ({
  id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  conversationId,
  fromMe: true,
  senderName: 'You',
  body,
  createdAt: new Date().toISOString(),
  status: 'sending',
});
