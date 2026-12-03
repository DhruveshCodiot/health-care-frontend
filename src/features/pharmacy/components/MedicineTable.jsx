import clsx from 'clsx';
import { CalendarX, PackagePlus, Pencil, Pill, Plus, Trash2 } from 'lucide-react';
import { Button, DataTable, ProgressBar, Select, StatusBadge } from '@/components/common';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';
import {
  INVENTORY_VIEW,
  MEDICINE_CATEGORY_OPTIONS,
  STOCK_STATUS_OPTIONS,
} from '../pharmacyConstants';
import { useMedicineList } from '../pharmacyHooks';
import { formatStrengthAndForm, getStockMeter } from '../pharmacyUtils';
import styles from './Pharmacy.module.css';

const StockMeter = ({ medicine }) => {
  const meter = getStockMeter(medicine);
  return (
    <div className={styles.stock}>
      <span className={styles.stockValues}>
        <strong>{formatNumber(medicine.stock)}</strong>
        <span>reorder at {formatNumber(medicine.reorderLevel)}</span>
      </span>
      <ProgressBar
        value={meter.value}
        max={meter.max}
        variant={meter.variant}
        size="sm"
        label={`${medicine.name} stock level`}
      />
    </div>
  );
};

const COLUMNS = [
  {
    key: 'name',
    header: 'Medicine',
    sortable: true,
    primary: true,
    render: (row) => (
      <div className={styles.cell}>
        <span className={styles.primary}>{row.name}</span>
        <span className={styles.secondary}>{row.genericName}</span>
      </div>
    ),
  },
  { key: 'category', header: 'Category', sortable: true, hideOnMobile: true },
  {
    key: 'strength',
    header: 'Form / Strength',
    render: (row) => formatStrengthAndForm(row),
  },
  { key: 'stock', header: 'Stock', sortable: true, render: (row) => <StockMeter medicine={row} /> },
  {
    key: 'unitPrice',
    header: 'Unit price',
    sortable: true,
    align: 'right',
    render: (row) => formatCurrency(row.unitPrice),
  },
  {
    key: 'expiryDate',
    header: 'Expiry',
    sortable: true,
    render: (row) => (
      <span className={clsx(styles.expiry, row.isExpired && styles.expired)}>
        {row.isExpired && <CalendarX size={14} aria-hidden="true" />}
        {formatDate(row.expiryDate)}
      </span>
    ),
  },
  {
    key: 'stockStatus',
    header: 'Status',
    render: (row) => <StatusBadge status={row.stockStatus} />,
  },
];

const EMPTY_COPY = {
  [INVENTORY_VIEW.ALL]: {
    icon: Pill,
    title: 'No medicines found',
    description: 'Add medicines to start tracking stock.',
  },
  [INVENTORY_VIEW.LOW_STOCK]: {
    icon: PackagePlus,
    title: 'No low-stock medicines',
    description: 'Every medicine is above its reorder level.',
  },
  [INVENTORY_VIEW.EXPIRED]: {
    icon: CalendarX,
    title: 'No expired medicines',
    description: 'All stock is within its expiry date.',
  },
};

/**
 * Medicine inventory table, reused for the Inventory, Low Stock and Expired tabs.
 * @param {{ view?: string, version: number, canWrite: boolean, onCreate: Function, onEdit: Function,
 *   onRestock: Function, onDelete: Function }} props
 */
const MedicineTable = ({
  view = INVENTORY_VIEW.ALL,
  version,
  canWrite,
  onCreate,
  onEdit,
  onRestock,
  onDelete,
}) => {
  const { medicines, meta, loading, error, refresh, query } = useMedicineList({ view, version });
  const isInventory = view === INVENTORY_VIEW.ALL;
  const filtered = Boolean(query.search || query.filters.category || query.filters.stockStatus);
  const empty = EMPTY_COPY[view] ?? EMPTY_COPY[INVENTORY_VIEW.ALL];

  const rowActions = canWrite
    ? (row) => [
        { key: 'restock', label: 'Restock', icon: PackagePlus, onClick: () => onRestock(row) },
        { key: 'edit', label: 'Edit', icon: Pencil, onClick: () => onEdit(row) },
        {
          key: 'delete',
          label: 'Delete',
          icon: Trash2,
          danger: true,
          onClick: () => onDelete(row),
        },
      ]
    : undefined;

  return (
    <DataTable
      caption="Medicine inventory"
      columns={COLUMNS}
      data={medicines}
      loading={loading}
      error={error}
      onRetry={refresh}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search name, generic, batch…',
      }}
      toolbar={
        <>
          <Select
            label="Category"
            hideLabel
            placeholder="All categories"
            options={MEDICINE_CATEGORY_OPTIONS}
            value={query.filters.category}
            onChange={(event) => query.setFilter('category', event.target.value)}
            containerClassName={styles.filter}
          />
          {isInventory && (
            <Select
              label="Stock status"
              hideLabel
              placeholder="All stock statuses"
              options={STOCK_STATUS_OPTIONS}
              value={query.filters.stockStatus}
              onChange={(event) => query.setFilter('stockStatus', event.target.value)}
              containerClassName={styles.filter}
            />
          )}
        </>
      }
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta ?? undefined}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      rowActions={rowActions}
      emptyState={{
        icon: empty.icon,
        title: filtered ? 'No medicines match your filters' : empty.title,
        description: filtered ? 'Try adjusting your search or filters.' : empty.description,
        action:
          canWrite && isInventory && !filtered ? (
            <Button icon={Plus} onClick={onCreate}>
              Add Medicine
            </Button>
          ) : undefined,
      }}
    />
  );
};

export default MedicineTable;
