import { useMemo } from 'react';
import { Clock, Thermometer, TriangleAlert } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import ListRows from '../ListRows';
import { toVitalsDueItems } from '../../utils/nurseStation';

/** Observation rounds due next, overdue first. Frequency follows the patient's NEWS2. */
const VitalsDueCard = ({ rows }) => {
  const items = useMemo(() => toVitalsDueItems(rows), [rows]);
  const overdue = items.filter((item) => item.overdue).length;

  return (
    <Card
      title="Vitals Due"
      subtitle="Next observation round per patient"
      actions={
        <Badge variant={overdue ? 'danger' : 'success'} dot>
          {overdue ? `${overdue} overdue` : 'All on time'}
        </Badge>
      }
    >
      <ListRows
        label="Vitals due"
        empty={{ icon: Thermometer, title: 'No observations scheduled' }}
        items={items.slice(0, 8).map((item) => ({
          id: item.id,
          icon: item.overdue ? TriangleAlert : Clock,
          tone: item.overdue ? 'danger' : item.risk === 'low' ? 'neutral' : item.acuity.variant,
          title: `${item.bedNumber} · ${item.patientName}`,
          subtitle: item.lastLabel,
          to: item.to,
          trailing: (
            <Badge variant={item.overdue ? 'danger' : 'neutral'} size="sm">
              {item.dueLabel}
            </Badge>
          ),
        }))}
      />
    </Card>
  );
};

export default VitalsDueCard;
