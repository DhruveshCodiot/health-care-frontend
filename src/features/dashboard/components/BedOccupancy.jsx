import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import Card from '@/components/common/Card';
import ProgressBar from '@/components/common/ProgressBar';
import { DonutChart } from '@/components/charts';
import { ROUTES } from '@/constants/routes';
import { summarizeOccupancy } from '../dashboardSelectors';
import styles from './Dashboard.module.css';

const BedOccupancy = ({ wards = [] }) => {
  const summary = useMemo(() => summarizeOccupancy(wards), [wards]);
  const donutData = useMemo(
    () => [
      { name: 'Occupied', value: summary.occupied },
      { name: 'Available', value: summary.available },
    ],
    [summary],
  );

  return (
    <Card
      title="Bed Occupancy"
      subtitle={`${summary.occupied} of ${summary.total} beds in use`}
      actions={
        <Link to={ROUTES.BEDS} className={styles.cardLink}>
          Manage beds
        </Link>
      }
    >
      <DonutChart
        data={donutData}
        size={150}
        centerValue={`${summary.rate}%`}
        centerLabel="occupied"
        ariaLabel="Overall bed occupancy"
      />
      <ul className={styles.wardList}>
        {wards.map((ward) => (
          <li key={ward.ward}>
            <ProgressBar
              value={ward.occupied}
              max={ward.total}
              variant="auto"
              size="sm"
              label={ward.ward}
              showValue
            />
            <span className={styles.wardMeta}>
              {ward.occupied}/{ward.total} beds
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export default BedOccupancy;
