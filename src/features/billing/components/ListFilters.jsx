import { RotateCcw } from 'lucide-react';
import { Button, DatePicker, Select } from '@/components/common';
import styles from './Billing.module.css';

/**
 * Filter bar for billing lists. `selects` describes the dropdown filters; a from/to date
 * range is always included. Values live in `useListQuery().filters`.
 *
 * @param {{
 *   filters: Record<string, string>, onChange: (key: string, value: string) => void,
 *   onReset: () => void, hasActiveFilters: boolean,
 *   selects: Array<{ key: string, label: string, placeholder: string, options: Array<{ value: string, label: string }>, loading?: boolean }>,
 *   dateLabel?: string,
 * }} props
 */
const ListFilters = ({
  filters,
  onChange,
  onReset,
  hasActiveFilters,
  selects,
  dateLabel = 'Date',
}) => (
  <div className={styles.filtersBar} role="group" aria-label="Filters">
    {selects.map((select) => (
      <Select
        key={select.key}
        label={select.label}
        placeholder={select.placeholder}
        options={select.options}
        loading={select.loading}
        value={filters[select.key] ?? ''}
        onChange={(event) => onChange(select.key, event.target.value)}
      />
    ))}
    <DatePicker
      label={`${dateLabel} from`}
      value={filters.from ?? ''}
      max={filters.to || undefined}
      onChange={(event) => onChange('from', event.target.value)}
    />
    <DatePicker
      label={`${dateLabel} to`}
      value={filters.to ?? ''}
      min={filters.from || undefined}
      onChange={(event) => onChange('to', event.target.value)}
    />
    <div className={styles.filtersReset}>
      <Button variant="ghost" icon={RotateCcw} onClick={onReset} disabled={!hasActiveFilters}>
        Reset
      </Button>
    </div>
  </div>
);

export default ListFilters;
