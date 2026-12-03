import { useMemo } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import ListRows from '../ListRows';
import { summarizePrecautions, toIsolationItems } from '../../utils/clinical';
import styles from './Clinical.module.css';

const TONE_TO_VARIANT = { warning: 'warning', info: 'info', danger: 'danger', purple: 'purple' };

/** Infection control: patients under transmission-based or protective precautions. */
const IsolationCard = ({ rows }) => {
  const items = useMemo(() => toIsolationItems(rows), [rows]);
  const summary = useMemo(() => summarizePrecautions(rows), [rows]);

  return (
    <Card title="Infection Control" subtitle={`${items.length} patients in isolation`}>
      {summary.length > 0 && (
        <div className={styles.chips} role="group" aria-label="Isolation by precaution type">
          {summary.map((item) => (
            <Badge key={item.key} variant={TONE_TO_VARIANT[item.tone] ?? 'neutral'} size="sm">
              {item.label}: {item.count}
            </Badge>
          ))}
        </div>
      )}
      <ListRows
        label="Patients in isolation"
        empty={{ icon: ShieldCheck, title: 'No patients in isolation' }}
        items={items.slice(0, 8).map((item) => ({
          id: item.id,
          icon: ShieldAlert,
          tone: item.precaution.tone,
          title: item.title,
          subtitle: item.subtitle,
          meta: item.meta,
          to: item.to,
          trailing: (
            <Badge variant={TONE_TO_VARIANT[item.precaution.tone] ?? 'neutral'} size="sm">
              {item.precaution.label}
            </Badge>
          ),
        }))}
      />
    </Card>
  );
};

export default IsolationCard;
