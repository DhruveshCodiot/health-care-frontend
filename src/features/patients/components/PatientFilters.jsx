import { FilterX } from 'lucide-react';
import { Button, Select } from '@/components/common';
import { GENDER_OPTIONS, PATIENT_STATUS, toStatusOptions } from '@/constants/status';
import styles from './PatientFilters.module.css';

const STATUS_OPTIONS = toStatusOptions(PATIENT_STATUS);

/** Status / gender / department filters rendered in the patients table toolbar. */
const PatientFilters = ({
  filters,
  onChange,
  departmentOptions,
  departmentsLoading,
  canReset,
  onReset,
}) => (
  <div className={styles.filters}>
    <Select
      label="Status"
      hideLabel
      placeholder="All statuses"
      options={STATUS_OPTIONS}
      value={filters.status}
      onChange={(event) => onChange('status', event.target.value)}
      containerClassName={styles.filter}
    />
    <Select
      label="Gender"
      hideLabel
      placeholder="All genders"
      options={GENDER_OPTIONS}
      value={filters.gender}
      onChange={(event) => onChange('gender', event.target.value)}
      containerClassName={styles.filter}
    />
    <Select
      label="Department"
      hideLabel
      placeholder="All departments"
      options={departmentOptions}
      loading={departmentsLoading}
      value={filters.departmentId}
      onChange={(event) => onChange('departmentId', event.target.value)}
      containerClassName={styles.filter}
    />
    {canReset && (
      <Button variant="ghost" size="sm" icon={FilterX} onClick={onReset}>
        Reset
      </Button>
    )}
  </div>
);

export default PatientFilters;
