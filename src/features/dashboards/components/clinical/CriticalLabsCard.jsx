import { useMemo, useState } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { CheckCircle2, FlaskConical } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import { useToast } from '@/hooks/useToast';
import ListRows from '../ListRows';
import { toCriticalLabItems } from '../../utils/clinical';
import styles from './Clinical.module.css';

/**
 * Critical laboratory values. Acknowledgement is recorded locally (optimistic) - the mock API has
 * no acknowledgement endpoint yet.
 */
const CriticalLabsCard = ({ labs }) => {
  const toast = useToast();
  const [acknowledgedIds, setAcknowledgedIds] = useState([]);
  const items = useMemo(() => toCriticalLabItems(labs, acknowledgedIds), [labs, acknowledgedIds]);
  const pending = items.filter((item) => !item.acknowledged).length;

  const acknowledge = (item) => {
    setAcknowledgedIds((ids) => [...ids, item.id]);
    toast.success('Result acknowledged', `${item.parameter} for ${item.patientName}`);
  };

  return (
    <Card
      title="Critical Lab Results"
      subtitle="Last 7 days"
      actions={
        <Badge variant={pending ? 'danger' : 'success'} dot>
          {pending ? `${pending} to acknowledge` : 'All acknowledged'}
        </Badge>
      }
    >
      <ListRows
        label="Critical lab results"
        empty={{
          icon: FlaskConical,
          title: 'No critical results',
          description: 'Critical values reported by the laboratory appear here.',
        }}
        items={items.map((item) => ({
          id: item.id,
          icon: FlaskConical,
          tone: item.acknowledged ? 'neutral' : 'danger',
          title: (
            <span className={styles.labTitle}>
              <span>{item.parameter}</span>
              <span className={styles.labValue}>
                {item.valueLabel} ({item.direction === 'low' ? 'critically low' : 'critically high'}
                )
              </span>
            </span>
          ),
          subtitle: (
            <>
              <Link to={item.to} className={styles.inlineLink}>
                {item.patientName}
              </Link>
              {` · ${item.testName}${item.rangeLabel ? ` · ${item.rangeLabel}` : ''} · ${item.resulted}`}
            </>
          ),
          trailing: item.acknowledged ? (
            <span className={styles.ackDone}>
              <CheckCircle2 size={14} aria-hidden="true" /> Acknowledged
            </span>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => acknowledge(item)}
              aria-label={`Acknowledge ${item.parameter} result for ${item.patientName}`}
            >
              Acknowledge
            </Button>
          ),
        }))}
      />
    </Card>
  );
};

export default CriticalLabsCard;
