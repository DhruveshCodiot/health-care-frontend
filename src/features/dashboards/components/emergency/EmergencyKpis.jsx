import StatCard from '@/components/common/StatCard';
import styles from './Emergency.module.css';

/** Five-up KPI strip (the shared KpiGrid is fixed at four columns). */
const EmergencyKpis = ({ items, label = 'Emergency key metrics' }) => (
  <section className={styles.kpis} aria-label={label}>
    {items.map(({ key, ...card }) => (
      <StatCard key={key} {...card} />
    ))}
  </section>
);

export default EmergencyKpis;
