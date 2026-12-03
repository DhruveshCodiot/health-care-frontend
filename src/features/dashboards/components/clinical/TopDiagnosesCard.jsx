import { DonutChart } from '@/components/charts';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import styles from './Clinical.module.css';

/** Working diagnoses of current inpatients (top five + other). */
const TopDiagnosesCard = ({ data }) => (
  <Card title="Top Diagnoses" subtitle="Current inpatients">
    {data?.length ? (
      <div className={styles.donut}>
        <DonutChart data={data} centerLabel="Inpatients" ariaLabel="Top inpatient diagnoses" />
      </div>
    ) : (
      <EmptyState compact title="No inpatients" />
    )}
  </Card>
);

export default TopDiagnosesCard;
