import { Avatar, Badge, Card, StatusBadge } from '@/components/common';
import { formatDate } from '@/utils/formatDate';
import { getAccountSummary } from '../settingsUtils';
import styles from './Settings.module.css';

/** Read-only account overview: photo, role and status are managed by administrators. */
const ProfileSummaryCard = ({ profile }) => {
  const { name, roleLabel } = getAccountSummary(profile);
  return (
    <Card>
      <div className={styles.profileCard}>
        <Avatar name={name} src={profile.avatar} size="xl" />
        <div>
          <p className={styles.profileName}>{name}</p>
          {profile.title && <p className={styles.meta}>{profile.title}</p>}
        </div>
        <div className={styles.profileBadges}>
          <Badge variant="primary">{roleLabel}</Badge>
          <StatusBadge status={profile.status} />
        </div>
        <dl className={styles.profileFacts}>
          <div>
            <dt>Employee ID</dt>
            <dd>{profile.id}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{profile.email}</dd>
          </div>
          <div>
            <dt>Department</dt>
            <dd>{profile.department || '—'}</dd>
          </div>
          {profile.joinedAt && (
            <div>
              <dt>Joined</dt>
              <dd>{formatDate(profile.joinedAt)}</dd>
            </div>
          )}
        </dl>
      </div>
    </Card>
  );
};

export default ProfileSummaryCard;
