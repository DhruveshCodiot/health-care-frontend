import { useEffect, useMemo, useRef } from 'react';
import clsx from 'clsx';
import { AlertCircle, ArrowLeft, Clock, MessagesSquare } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import Skeleton from '@/components/common/Skeleton';
import { formatDateTime } from '@/utils/formatDate';
import { formatMessageTime, getPresenceLabel, groupMessagesByDay } from '../messageUtils';
import MessageComposer from './MessageComposer';
import styles from './Messages.module.css';

const MessageStatus = ({ message, onRetry, onDiscard }) => {
  if (message.status === 'sending') {
    return (
      <span className={styles.status}>
        <Clock size={12} aria-hidden="true" /> Sending…
      </span>
    );
  }
  if (message.status === 'failed') {
    return (
      <span className={clsx(styles.status, styles.statusFailed)} role="alert">
        <AlertCircle size={12} aria-hidden="true" /> Not sent.
        <button type="button" className={styles.statusAction} onClick={() => onRetry(message)}>
          Retry
        </button>
        <button type="button" className={styles.statusAction} onClick={() => onDiscard(message)}>
          Discard
        </button>
      </span>
    );
  }
  return null;
};

const ConversationThread = ({
  conversation,
  messages,
  loading,
  error,
  onRetryLoad,
  onSend,
  onRetryMessage,
  onDiscardMessage,
  onBack,
}) => {
  const scrollRef = useRef(null);
  const days = useMemo(() => groupMessagesByDay(messages), [messages]);
  const lastMessageId = messages[messages.length - 1]?.id;

  // Keep the newest message in view when the thread opens or a message arrives.
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lastMessageId, conversation?.id]);

  if (loading) {
    return (
      <section className={styles.threadPane} aria-busy="true" aria-label="Loading conversation">
        <div className={styles.threadHeader}>
          <Skeleton circle height={40} />
          <Skeleton width="40%" height={16} />
        </div>
        <div className={styles.threadLoading}>
          <Skeleton count={5} height={44} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className={styles.threadPane}>
        <ErrorState message={error.message} onRetry={onRetryLoad} />
      </section>
    );
  }

  if (!conversation) {
    return (
      <section className={clsx(styles.threadPane, styles.threadEmpty)}>
        <EmptyState
          icon={MessagesSquare}
          title="Select a conversation"
          description="Choose a conversation from the list or start a new one."
        />
      </section>
    );
  }

  const { participant } = conversation;

  return (
    <section className={styles.threadPane} aria-label={`Conversation with ${participant.name}`}>
      <header className={styles.threadHeader}>
        {onBack && (
          <Button
            variant="ghost"
            iconOnly
            icon={ArrowLeft}
            onClick={onBack}
            aria-label="Back to conversations"
            className={styles.backButton}
          />
        )}
        <Avatar
          name={participant.name}
          size="md"
          status={participant.online ? 'online' : undefined}
        />
        <div className={styles.threadTitle}>
          <h2>{participant.name}</h2>
          <p>{getPresenceLabel(participant)}</p>
        </div>
      </header>

      <div ref={scrollRef} className={styles.messages} aria-live="polite" aria-relevant="additions">
        {messages.length === 0 && (
          <EmptyState
            compact
            icon={MessagesSquare}
            title="No messages yet"
            description={`Say hello to ${participant.name}.`}
          />
        )}
        {days.map((day) => (
          <div key={day.key} className={styles.day}>
            <p className={styles.dayLabel}>
              <span>{day.label}</span>
            </p>
            <ol className={styles.dayMessages}>
              {day.messages.map((message) => (
                <li
                  key={message.id}
                  className={clsx(
                    styles.message,
                    message.fromMe ? styles.outgoing : styles.incoming,
                    message.grouped && styles.grouped,
                    message.status === 'failed' && styles.failed,
                  )}
                >
                  <span className="sr-only">{message.fromMe ? 'You' : message.senderName}: </span>
                  <p className={styles.bubbleText}>{message.body}</p>
                  <time
                    className={styles.bubbleTime}
                    dateTime={message.createdAt}
                    title={formatDateTime(message.createdAt)}
                  >
                    {formatMessageTime(message.createdAt)}
                  </time>
                  <MessageStatus
                    message={message}
                    onRetry={onRetryMessage}
                    onDiscard={onDiscardMessage}
                  />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <MessageComposer key={conversation.id} onSend={onSend} recipientName={participant.name} />
    </section>
  );
};

export default ConversationThread;
