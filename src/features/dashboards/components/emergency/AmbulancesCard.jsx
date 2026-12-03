import { useMemo } from 'react';
import { Ambulance } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import ListRows from '../ListRows';
import { toAmbulanceItems } from '../../utils/emergency';
import EsiBadge from './EsiBadge';
import styles from './Emergency.module.css';

/** Pre-alerted ambulances en route, soonest first. */
const AmbulancesCard = ({ ambulances }) => {
  const items = useMemo(() => toAmbulanceItems(ambulances), [ambulances]);
  return (
    <Card
      title="Inbound Ambulances"
      subtitle="Pre-alerts received in the last hour"
      actions={<Badge variant={items.length ? 'danger' : 'neutral'}>{items.length} en route</Badge>}
    >
      <ListRows
        label="Inbound ambulances"
        empty={{
          icon: Ambulance,
          title: 'No ambulances inbound',
          description: 'Pre-alerts from EMS crews appear here.',
        }}
        items={items.map((item) => ({
          id: item.id,
          icon: Ambulance,
          tone: item.esi <= 2 ? 'danger' : 'warning',
          title: (
            <span className={styles.titleLine}>
              {item.unit} <EsiBadge level={item.esi} />
            </span>
          ),
          subtitle: `${item.patient} · ${item.complaint} · ${item.notes}`,
          trailing: (
            <span className={styles.eta}>
              {item.etaLabel}
              <span className={styles.etaTime}>{item.etaTime}</span>
            </span>
          ),
        }))}
      />
    </Card>
  );
};

export default AmbulancesCard;
