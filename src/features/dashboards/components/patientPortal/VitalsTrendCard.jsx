import { useMemo } from 'react';
import { LineChart } from '@/components/charts';
import Card from '@/components/common/Card';
import { VITALS_SERIES, buildVitalsTiles, formatMonth } from '../../utils/patientPortal';
import styles from './PatientPortal.module.css';

/**
 * Latest vitals plus a six-month blood-pressure trend.
 * @param {{ trend: object[], latest: object }} props
 */
const VitalsTrendCard = ({ trend = [], latest }) => {
  const tiles = useMemo(() => buildVitalsTiles(latest), [latest]);

  return (
    <Card title="Vitals Trend" subtitle="Blood pressure over the last 6 months">
      <dl className={styles.vitals}>
        {tiles.map((tile) => (
          <div key={tile.key} className={styles.vital}>
            <dt>{tile.label}</dt>
            <dd>{tile.value}</dd>
          </div>
        ))}
      </dl>
      <LineChart
        data={trend}
        xKey="month"
        series={VITALS_SERIES}
        xFormatter={formatMonth}
        height={220}
        ariaLabel="Systolic and diastolic blood pressure by month"
      />
    </Card>
  );
};

export default VitalsTrendCard;
