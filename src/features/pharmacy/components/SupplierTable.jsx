import { Star, Truck } from 'lucide-react';
import { DataTable, StatusBadge } from '@/components/common';
import { useSuppliers } from '../pharmacyHooks';
import styles from './Pharmacy.module.css';

const COLUMNS = [
  {
    key: 'name',
    header: 'Supplier',
    sortable: true,
    primary: true,
    render: (row) => (
      <div className={styles.cell}>
        <span className={styles.primary}>{row.name}</span>
        <span className={styles.secondary}>{row.city}</span>
      </div>
    ),
  },
  {
    key: 'contactPerson',
    header: 'Contact',
    sortable: true,
    render: (row) => (
      <div className={styles.cell}>
        <span>{row.contactPerson}</span>
        <a className={styles.secondary} href={`mailto:${row.email}`}>
          {row.email}
        </a>
      </div>
    ),
  },
  { key: 'phone', header: 'Phone', hideOnMobile: true },
  { key: 'medicinesCount', header: 'Medicines', sortable: true, align: 'right' },
  {
    key: 'leadTimeDays',
    header: 'Lead time',
    sortable: true,
    align: 'right',
    render: (row) => `${row.leadTimeDays} days`,
  },
  {
    key: 'rating',
    header: 'Rating',
    sortable: true,
    render: (row) => (
      <span className={styles.rating}>
        <Star size={14} className={styles.ratingIcon} aria-hidden="true" />
        {row.rating.toFixed(1)}
        <span className="sr-only">out of 5</span>
      </span>
    ),
  },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
];

/** Supplier directory (client-side search, sort and paging). */
const SupplierTable = () => {
  const { suppliers, loading, error, refresh } = useSuppliers();
  return (
    <DataTable
      caption="Suppliers"
      columns={COLUMNS}
      data={suppliers}
      loading={loading}
      error={error}
      onRetry={refresh}
      clientSide
      emptyState={{
        icon: Truck,
        title: 'No suppliers found',
        description: 'Suppliers you purchase from will be listed here.',
      }}
    />
  );
};

export default SupplierTable;
