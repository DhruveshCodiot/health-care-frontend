import clsx from 'clsx';
import { MessageSquarePlus, MessagesSquare } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import SearchInput from '@/components/common/SearchInput';
import Skeleton from '@/components/common/Skeleton';
import { formatRelativeTime } from '@/utils/formatDate';
import { getPreview } from '../messageUtils';
import styles from './Messages.module.css';

const ConversationList = ({
  conversations,
  activeId,
  onSelect,
  search,
  onSearchChange,
  loading,
  error,
  onRetry,
  onNew,
}) => (
  <aside className={styles.listPane} aria-label="Conversations">
    <div className={styles.listToolbar}>
      <SearchInput
        value={search}
        onChange={onSearchChange}
        placeholder="Search conversations…"
        label="Search conversations"
        className={styles.listSearch}
      />
      <Button
        variant="secondary"
        iconOnly
        icon={MessageSquarePlus}
        onClick={onNew}
        aria-label="New conversation"
        title="New conversation"
      />
    </div>

    <div className={styles.listBody}>
      {loading && (
        <div className={styles.listLoading}>
          <Skeleton count={6} height={52} />
        </div>
      )}
      {!loading && error && <ErrorState compact message={error.message} onRetry={onRetry} />}
      {!loading && !error && conversations.length === 0 && (
        <EmptyState
          compact
          icon={MessagesSquare}
          title={search ? 'No conversations found' : 'No conversations yet'}
          description={
            search ? 'Try a different name or keyword.' : 'Start a conversation with a colleague.'
          }
        />
      )}
      {!loading && conversations.length > 0 && (
        <ul className={styles.conversations}>
          {conversations.map((conversation) => {
            const active = conversation.id === activeId;
            const { participant, lastMessage, unread } = conversation;
            return (
              <li key={conversation.id}>
                <button
                  type="button"
                  className={clsx(styles.conversation, active && styles.conversationActive)}
                  onClick={() => onSelect(conversation.id)}
                  aria-current={active ? 'true' : undefined}
                  aria-label={`${participant.name}${unread ? `, ${unread} unread` : ''}`}
                >
                  <Avatar
                    name={participant.name}
                    size="md"
                    status={participant.online ? 'online' : undefined}
                  />
                  <span className={styles.conversationBody}>
                    <span className={styles.conversationTop}>
                      <span
                        className={clsx(styles.conversationName, unread > 0 && styles.unreadName)}
                      >
                        {participant.name}
                      </span>
                      {lastMessage && (
                        <time className={styles.conversationTime} dateTime={lastMessage.createdAt}>
                          {formatRelativeTime(lastMessage.createdAt)}
                        </time>
                      )}
                    </span>
                    <span className={styles.conversationBottom}>
                      <span className={clsx(styles.preview, unread > 0 && styles.unreadPreview)}>
                        {getPreview(lastMessage)}
                      </span>
                      {unread > 0 && (
                        <span className={styles.unreadBadge} aria-hidden="true">
                          {unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  </aside>
);

export default ConversationList;
