import { BarChart } from '@/components/charts';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { formatNumber } from '@/utils/formatCurrency';
import { ADMISSION_SERIES, sumAdmissions } from '../../utils/clinical';
import styles from './Clinical.module.css';

/** Last 30 days of admissions per department, stacked by admission type. */
const AdmissionsByDepartmentCard = ({ rows }) => {
  const total = sumAdmissions(rows);
  return (
    <Card
      title="Admissions by Department"
      subtitle="Last 30 days, by admission type"
      actions={
        <span className={styles.chartTotal}>
          <strong>{formatNumber(total)}</strong> admissions
        </span>
      }
    >
      {total ? (
        <BarChart
          data={rows}
          xKey="department"
          series={ADMISSION_SERIES}
          layout="vertical"
          stacked
          height={Math.max(240, rows.length * 38)}
          ariaLabel="Admissions by department over the last 30 days"
        />
      ) : (
        <EmptyState compact title="No admissions in the last 30 days" />
      )}
    </Card>
  );
};

export default AdmissionsByDepartmentCard;
