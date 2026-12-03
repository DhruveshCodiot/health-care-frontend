import { Mail } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import { formatRelativeTime } from '@/utils/formatDate';
import { ListRows } from '../index';
import styles from './PatientPortal.module.css';

/**
 * Secure messages from the care team, newest first.
 * @param {{ messages: object[] }} props
 */
const MessagesCard = ({ messages = [] }) => {
  const unread = messages.filter((message) => message.unread).length;

  return (
    <Card title="Messages" subtitle={unread ? `${unread} unread` : 'All caught up'}>
      <ListRows
        label="Messages from your care team"
        items={messages.map((message) => ({
          id: message.id,
          avatarName: message.from,
          title: message.subject,
          subtitle: (
            <>
              <span className={styles.messageFrom}>
                {message.from} · {message.role}
              </span>
              <span className={styles.messagePreview}>{message.preview}</span>
            </>
          ),
          meta: formatRelativeTime(message.at),
          trailing: message.unread ? (
            <Badge variant="primary" size="sm" dot>
              New
            </Badge>
          ) : null,
        }))}
        empty={{ icon: Mail, title: 'No messages yet' }}
      />
    </Card>
  );
};

export default MessagesCard;
