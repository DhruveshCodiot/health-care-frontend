import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_CONFIG } from '@/config/app.config';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { normalizeError } from '@/utils/error';
import { messageService } from './messageService';
import { LIST_POLL_MS, THREAD_POLL_MS, createPendingMessage } from './messageUtils';

const usePolling = (callback, interval, enabled = true) => {
  useEffect(() => {
    if (!enabled || !interval) return undefined;
    const timer = setInterval(callback, interval);
    return () => clearInterval(timer);
  }, [callback, interval, enabled]);
};

/** Conversation list with debounced search and background refresh. */
export const useConversations = () => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, APP_CONFIG.searchDebounceMs);
  const { data, meta, loading, error, execute } = useApi(messageService.listConversations);

  const reload = useCallback(
    () => execute({ search: debouncedSearch.trim() }).catch(() => {}),
    [execute, debouncedSearch],
  );

  useEffect(() => {
    reload();
  }, [reload]);
  usePolling(reload, LIST_POLL_MS);

  return {
    conversations: data ?? [],
    unread: meta?.unread ?? 0,
    loading: loading && !data,
    error,
    search,
    setSearch,
    reload,
  };
};

/**
 * One conversation: loads messages, polls for replies, marks incoming messages as read and
 * sends with optimistic updates (failed sends stay visible with a retry).
 */
export const useConversationThread = (conversationId, { onActivity } = {}) => {
  const { data, loading, error, execute, setData } = useApi(messageService.getConversation);
  const [pending, setPending] = useState([]);
  const lastReadRef = useRef(null);
  const onActivityRef = useRef(onActivity);
  onActivityRef.current = onActivity;

  const load = useCallback(() => {
    if (!conversationId) return Promise.resolve();
    return execute(conversationId).catch(() => {});
  }, [execute, conversationId]);

  useEffect(() => {
    setPending([]);
    setData(null);
    lastReadRef.current = null;
    load();
  }, [load, setData]);
  usePolling(load, THREAD_POLL_MS, Boolean(conversationId));

  // Mark as read whenever unread incoming messages are on screen.
  useEffect(() => {
    if (!data || data.id !== conversationId || !data.unread) return;
    const marker = `${data.id}:${data.lastMessage?.createdAt}`;
    if (lastReadRef.current === marker) return;
    lastReadRef.current = marker;
    messageService
      .markRead(data.id)
      .then(() => onActivityRef.current?.())
      .catch(() => {});
  }, [data, conversationId]);

  const deliver = useCallback(
    async (message) => {
      setPending((current) =>
        current.map((item) => (item.id === message.id ? { ...item, status: 'sending' } : item)),
      );
      try {
        await messageService.sendMessage(conversationId, message.body);
        setPending((current) => current.filter((item) => item.id !== message.id));
        await load();
        onActivityRef.current?.();
        return true;
      } catch (rawError) {
        const appError = normalizeError(rawError);
        setPending((current) =>
          current.map((item) =>
            item.id === message.id ? { ...item, status: 'failed', error: appError.message } : item,
          ),
        );
        return false;
      }
    },
    [conversationId, load],
  );

  const send = useCallback(
    (body) => {
      const message = createPendingMessage(conversationId, body);
      setPending((current) => [...current, message]);
      return deliver(message);
    },
    [conversationId, deliver],
  );

  const retry = useCallback((message) => deliver(message), [deliver]);
  const discard = useCallback(
    (message) => setPending((current) => current.filter((item) => item.id !== message.id)),
    [],
  );

  const current = data?.id === conversationId ? data : null;
  const messages = useMemo(
    () => [...(current?.messages ?? []), ...pending],
    [current?.messages, pending],
  );

  return {
    conversation: current,
    messages,
    loading: loading && !current,
    error: current ? null : error,
    reload: load,
    send,
    retry,
    discard,
  };
};

/** Colleague directory for starting a new conversation. */
export const useContacts = (open) => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, APP_CONFIG.searchDebounceMs);
  const { data, loading, error, execute } = useApi(messageService.listContacts);

  useEffect(() => {
    if (!open) return;
    execute({ search: debouncedSearch.trim() }).catch(() => {});
  }, [open, debouncedSearch, execute]);

  return { contacts: data ?? [], loading, error, search, setSearch };
};

export const startConversation = async (participantId) => {
  try {
    const { data } = await messageService.startConversation(participantId);
    return data;
  } catch (error) {
    throw normalizeError(error);
  }
};
