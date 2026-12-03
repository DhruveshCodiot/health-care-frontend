import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { NotebookPen } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { toHandoverItems } from '../../utils/nurseStation';
import styles from './NurseStation.module.css';

/** Handover from the outgoing shift plus the team currently on duty. */
const HandoverCard = ({ notes, nurses = [] }) => {
  const items = useMemo(() => toHandoverItems(notes), [notes]);

  return (
    <Card title="Handover Notes" subtitle="From the outgoing shift">
      {nurses.length > 0 && (
        <ul className={styles.team} aria-label="Nurses on duty">
          {nurses.map((nurse) => (
            <li key={nurse.id} className={styles.member}>
              <Avatar name={nurse.name} size="sm" />
              <span className={styles.stack}>
                <span className={styles.strong}>{nurse.name}</span>
                <span className={styles.muted}>{nurse.designation}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {items.length ? (
        <ul className={styles.notes} aria-label="Handover notes">
          {items.map((note) => (
            <li key={note.id} className={styles.note}>
              <div className={styles.noteHeader}>
                <Link to={note.to} className={styles.link}>
                  {note.bedNumber} · {note.patientName}
                </Link>
                <Badge variant={note.priorityMeta.variant} size="sm">
                  {note.priorityMeta.label} priority
                </Badge>
              </div>
              <p className={styles.noteText}>{note.note}</p>
              <span className={styles.muted}>{note.written}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact icon={NotebookPen} title="No handover concerns recorded" />
      )}
    </Card>
  );
};

export default HandoverCard;
