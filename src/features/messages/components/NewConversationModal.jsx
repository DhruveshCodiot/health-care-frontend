import { useState } from 'react';
import { UserSearch } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import Modal from '@/components/common/Modal';
import SearchInput from '@/components/common/SearchInput';
import Skeleton from '@/components/common/Skeleton';
import Spinner from '@/components/common/Spinner';
import { useContacts } from '../messageHooks';
import { getPresenceLabel } from '../messageUtils';
import styles from './Messages.module.css';

/** Pick a colleague to start (or resume) a conversation with. */
const NewConversationModal = ({ open, onClose, onSelect }) => {
  const { contacts, loading, error, search, setSearch } = useContacts(open);
  const [startingId, setStartingId] = useState(null);

  const handleSelect = async (contact) => {
    setStartingId(contact.id);
    try {
      await onSelect(contact);
    } finally {
      setStartingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New conversation"
      description="Message a doctor or nurse."
      size="md"
    >
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search by name, department or role…"
        label="Search colleagues"
        data-autofocus
      />
      <div className={styles.contacts}>
        {loading && contacts.length === 0 && <Skeleton count={5} height={44} />}
        {error && <ErrorState compact message={error.message} />}
        {!loading && !error && contacts.length === 0 && (
          <EmptyState compact icon={UserSearch} title="No colleagues found" />
        )}
        {contacts.length > 0 && (
          <ul>
            {contacts.map((contact) => (
              <li key={contact.id}>
                <button
                  type="button"
                  className={styles.contact}
                  onClick={() => handleSelect(contact)}
                  disabled={Boolean(startingId)}
                >
                  <Avatar
                    name={contact.name}
                    size="sm"
                    status={contact.online ? 'online' : undefined}
                  />
                  <span className={styles.contactBody}>
                    <span className={styles.contactName}>{contact.name}</span>
                    <span className={styles.contactMeta}>
                      {getPresenceLabel(contact)} · {contact.department}
                    </span>
                  </span>
                  {startingId === contact.id && <Spinner size="sm" label="Opening conversation" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};

export default NewConversationModal;
