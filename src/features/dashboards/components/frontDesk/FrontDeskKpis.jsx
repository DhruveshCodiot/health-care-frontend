import StatCard from '@/components/common/StatCard';
import styles from './FrontDesk.module.css';

/**
 * Five-up KPI row (the shared KpiGrid is four-up).
 * @param {{ items: Array<{ key: string } & object> }} props
 */
const FrontDeskKpis = ({ items }) => (
  <section className={styles.kpis} aria-label="Key metrics">
    {items.map(({ key, ...card }) => (
      <StatCard key={key} {...card} />
    ))}
  </section>
);

export default FrontDeskKpis;
