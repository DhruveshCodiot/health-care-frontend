import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import PageContainer from '@/components/layout/PageContainer';
import { BREAKPOINTS, useMediaQuery } from '@/hooks/useMediaQuery';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import ConversationList from '../components/ConversationList';
import ConversationThread from '../components/ConversationThread';
import NewConversationModal from '../components/NewConversationModal';
import { startConversation, useConversationThread, useConversations } from '../messageHooks';
import styles from '../components/Messages.module.css';

const CONVERSATION_PARAM = 'c';

const MessagesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const isMobile = useMediaQuery(BREAKPOINTS.mobile);
  const toast = useToast();
  const newConversation = useModal();
  const selectedId = searchParams.get(CONVERSATION_PARAM);

  const list = useConversations();
  const { reload: reloadList } = list;
  const thread = useConversationThread(selectedId, { onActivity: reloadList });

  const select = useCallback(
    (id, options) =>
      setSearchParams(id ? { [CONVERSATION_PARAM]: id } : {}, { replace: options?.replace }),
    [setSearchParams],
  );

  // Desktop opens the most recent conversation by default; mobile starts on the list.
  useEffect(() => {
    if (!selectedId && !isMobile && !list.search && list.conversations.length > 0) {
      select(list.conversations[0].id, { replace: true });
    }
  }, [selectedId, isMobile, list.search, list.conversations, select]);

  const handleStart = async (contact) => {
    try {
      const conversation = await startConversation(contact.id);
      newConversation.close();
      await reloadList();
      select(conversation.id);
    } catch (error) {
      toast.error('Unable to start conversation', error.message);
    }
  };

  const showThread = !isMobile || Boolean(selectedId);
  const showList = !isMobile || !selectedId;

  return (
    <PageContainer title="Messages" subtitle="Secure internal messaging across hospital staff.">
      <div className={clsx(styles.messenger, isMobile && styles.mobile)}>
        {showList && (
          <ConversationList
            conversations={list.conversations}
            activeId={selectedId}
            onSelect={select}
            search={list.search}
            onSearchChange={list.setSearch}
            loading={list.loading}
            error={list.error}
            onRetry={reloadList}
            onNew={newConversation.open}
          />
        )}
        {showThread && (
          <ConversationThread
            conversation={thread.conversation}
            messages={thread.messages}
            loading={Boolean(selectedId) && thread.loading}
            error={thread.error}
            onRetryLoad={thread.reload}
            onSend={thread.send}
            onRetryMessage={thread.retry}
            onDiscardMessage={thread.discard}
            onBack={isMobile ? () => select(null) : undefined}
          />
        )}
      </div>

      <NewConversationModal
        open={newConversation.isOpen}
        onClose={newConversation.close}
        onSelect={handleStart}
      />
    </PageContainer>
  );
};

export default MessagesPage;
