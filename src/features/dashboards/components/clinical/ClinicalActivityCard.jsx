import { useMemo } from 'react';
import { History } from 'lucide-react';
import Card from '@/components/common/Card';
import ListRows from '../ListRows';
import { toActivityItems } from '../../utils/clinical';

/** Admissions, discharges, transfers, critical results and escalations in the last 24 hours. */
const ClinicalActivityCard = ({ events }) => {
  const items = useMemo(() => toActivityItems(events), [events]);
  return (
    <Card title="Clinical Activity" subtitle="Last 24 hours">
      <ListRows
        label="Clinical activity"
        items={items}
        empty={{ icon: History, title: 'No recent clinical activity' }}
      />
    </Card>
  );
};

export default ClinicalActivityCard;
