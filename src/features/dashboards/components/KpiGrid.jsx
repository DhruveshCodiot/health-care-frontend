import StatCard from '@/components/common/StatCard';

/**
 * Row of StatCards (4 / 2 / 1 columns by breakpoint).
 * @param {{ items: Array<{ key: string } & import('react').ComponentProps<typeof StatCard>>, label?: string }} props
 */
const KpiGrid = ({ items, label = 'Key metrics' }) => (
  <section className="grid grid-4" aria-label={label}>
    {items.map(({ key, ...card }) => (
      <StatCard key={key} {...card} />
    ))}
  </section>
);

export default KpiGrid;
