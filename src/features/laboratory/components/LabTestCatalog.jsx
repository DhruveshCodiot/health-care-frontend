import { TestTube } from 'lucide-react';
import { DataTable } from '@/components/common';
import { formatCurrency } from '@/utils/formatCurrency';
import { useLabTests } from '../laboratoryHooks';
import { formatTurnaround } from '../laboratoryUtils';
import styles from './Laboratory.module.css';

const COLUMNS = [
  {
    key: 'code',
    header: 'Code',
    sortable: true,
    render: (row) => <span className="mono">{row.code}</span>,
  },
  {
    key: 'name',
    header: 'Test',
    sortable: true,
    primary: true,
    render: (row) => (
      <div className={styles.cell}>
        <span className={styles.primary}>{row.name}</span>
        <span className={styles.secondary}>
          {row.parameters.map((parameter) => parameter.name).join(', ')}
        </span>
      </div>
    ),
  },
  { key: 'category', header: 'Category', sortable: true },
  { key: 'sampleType', header: 'Sample', hideOnMobile: true },
  {
    key: 'turnaroundHours',
    header: 'Turnaround',
    sortable: true,
    align: 'right',
    render: (row) => formatTurnaround(row.turnaroundHours),
  },
  {
    key: 'price',
    header: 'Price',
    sortable: true,
    align: 'right',
    render: (row) => formatCurrency(row.price),
  },
];

/** Test catalogue with turnaround times and prices. */
const LabTestCatalog = () => {
  const { tests, loading, error, refresh } = useLabTests();
  return (
    <DataTable
      caption="Lab test catalogue"
      columns={COLUMNS}
      data={tests}
      loading={loading}
      error={error}
      onRetry={refresh}
      clientSide
      emptyState={{
        icon: TestTube,
        title: 'No lab tests configured',
        description: 'Tests offered by the laboratory appear here.',
      }}
    />
  );
};

export default LabTestCatalog;
