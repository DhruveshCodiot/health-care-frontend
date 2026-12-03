import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { BedDouble, TriangleAlert } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import ListRows from '../ListRows';
import { toBoardingItems } from '../../utils/emergency';
import EsiBadge from './EsiBadge';
import styles from './Emergency.module.css';

/** Patients with a decision to admit who are still waiting in the ED for an inpatient bed. */
const BoardingCard = ({ boarding }) => {
  const items = useMemo(() => toBoardingItems(boarding), [boarding]);
  return (
    <Card title="Bed Requests & Boarding" subtitle="Decision to admit, awaiting an inpatient bed">
      <ListRows
        label="Boarding patients"
        empty={{
          icon: BedDouble,
          title: 'No patients boarding',
          description: 'Admitted patients have all moved to the wards.',
        }}
        items={items.map((item) => ({
          id: item.id,
          icon: BedDouble,
          tone: item.bedStatus === 'assigned' ? 'success' : 'purple',
          title: (
            <span className={styles.titleLine}>
              <Link to={item.to} className={styles.inlineLink}>
                {item.patientName}
              </Link>
              <EsiBadge level={item.esi} />
            </span>
          ),
          subtitle:
            item.bedStatus === 'assigned'
              ? `${item.bay} → ${item.departmentName} · bed ${item.bedNumber} assigned`
              : `${item.bay} → ${item.departmentName} · ${item.availableBeds} beds free on ward`,
          trailing: (
            <span className={styles.boardingTime}>
              {item.breach ? (
                <span className={styles.boardingBreach}>
                  <TriangleAlert size={14} aria-hidden="true" />
                  {item.boardingLabel}
                </span>
              ) : (
                item.boardingLabel
              )}
              <Badge variant={item.bedStatus === 'assigned' ? 'success' : 'warning'} size="sm">
                {item.bedStatus === 'assigned' ? 'Bed assigned' : 'Bed requested'}
              </Badge>
            </span>
          ),
        }))}
      />
    </Card>
  );
};

export default BoardingCard;
