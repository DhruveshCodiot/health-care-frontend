import clsx from 'clsx';
import { LayoutGrid, List, RotateCcw } from 'lucide-react';
import { Button, SearchInput, Select } from '@/components/common';
import {
  DOCTOR_SORT_OPTIONS,
  DOCTOR_STATUS_OPTIONS,
  DOCTOR_VIEW,
  SPECIALIZATION_OPTIONS,
} from '../doctorConstants';
import { parseSortValue, toSortValue } from '../doctorHelpers';
import styles from './DoctorFilters.module.css';

const VIEW_OPTIONS = [
  { value: DOCTOR_VIEW.GRID, label: 'Grid view', icon: LayoutGrid },
  { value: DOCTOR_VIEW.TABLE, label: 'Table view', icon: List },
];

/**
 * Search, filters, sort and grid/table toggle for the doctors directory.
 * @param {{ query: ReturnType<import('@/hooks/useListQuery').useListQuery>, view: string, onViewChange: (view: string) => void,
 *   departmentOptions: Array<{ value: string, label: string }>, departmentsLoading?: boolean }} props
 */
const DoctorFilters = ({ query, view, onViewChange, departmentOptions, departmentsLoading }) => {
  const { search, setSearch, filters, setFilter, sort, setSort, resetFilters, hasActiveFilters } =
    query;

  const handleSortChange = (event) => {
    const { field, order } = parseSortValue(event.target.value);
    setSort(field, order);
  };

  return (
    <div className={styles.toolbar}>
      <div className={styles.primary}>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by name, ID, specialization or email…"
          label="Search doctors"
          className={styles.search}
        />
        <div className={styles.viewToggle} role="group" aria-label="Layout">
          {VIEW_OPTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              className={clsx(styles.viewButton, view === value && styles.viewActive)}
              aria-pressed={view === value}
              aria-label={label}
              title={label}
              onClick={() => onViewChange(value)}
            >
              <Icon size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      <div className="filters">
        <Select
          label="Department"
          value={filters.departmentId}
          onChange={(event) => setFilter('departmentId', event.target.value)}
          options={departmentOptions}
          placeholder="All departments"
          loading={departmentsLoading}
        />
        <Select
          label="Specialization"
          value={filters.specialization}
          onChange={(event) => setFilter('specialization', event.target.value)}
          options={SPECIALIZATION_OPTIONS}
          placeholder="All specializations"
        />
        <Select
          label="Status"
          value={filters.status}
          onChange={(event) => setFilter('status', event.target.value)}
          options={DOCTOR_STATUS_OPTIONS}
          placeholder="All statuses"
        />
        <Select
          label="Sort by"
          value={toSortValue(sort)}
          onChange={handleSortChange}
          options={DOCTOR_SORT_OPTIONS.filter((option) => option.value)}
          placeholder={DOCTOR_SORT_OPTIONS[0].label}
        />
        {hasActiveFilters && (
          <Button variant="ghost" icon={RotateCcw} onClick={resetFilters} className={styles.reset}>
            Reset filters
          </Button>
        )}
      </div>
    </div>
  );
};

export default DoctorFilters;
