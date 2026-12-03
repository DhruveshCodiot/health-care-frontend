import { useMemo, useState } from 'react';
import { BellOff } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import ListRows from '../ListRows';
import { toAlertItems } from '../../utils/nurseStation';
import styles from './NurseStation.module.css';

/** Nurse calls, device alarms and clinical alerts; acknowledging is recorded locally. */
const NurseCallsCard = ({ alerts }) => {
  const [acknowledgedIds, setAcknowledgedIds] = useState([]);
  const items = useMemo(() => toAlertItems(alerts, acknowledgedIds), [alerts, acknowledgedIds]);
  const open = items.filter((item) => !item.acknowledged).length;

  return (
    <Card
      title="Nurse Calls & Alerts"
      subtitle="Call bells, device alarms and escalations"
      actions={
        <Badge variant={open ? 'danger' : 'success'} dot>
          {open} open
        </Badge>
      }
    >
      <ListRows
        label="Nurse calls and alerts"
        empty={{ icon: BellOff, title: 'No active calls or alerts' }}
        items={items.map((item) => ({
          id: item.id,
          icon: item.icon,
          tone: item.tone,
          title: item.title,
          subtitle: `${item.subtitle} · ${item.meta}`,
          trailing: (
            <span className={styles.alertTrailing}>
              <Badge variant={item.acknowledged ? 'neutral' : item.priority.variant} size="sm">
                {item.acknowledged ? 'Acknowledged' : `${item.priority.label} priority`}
              </Badge>
              {!item.acknowledged && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAcknowledgedIds((ids) => [...ids, item.id])}
                  aria-label={`Acknowledge ${item.title} at ${item.subtitle}`}
                >
                  Acknowledge
                </Button>
              )}
            </span>
          ),
        }))}
      />
    </Card>
  );
};

export default NurseCallsCard;
