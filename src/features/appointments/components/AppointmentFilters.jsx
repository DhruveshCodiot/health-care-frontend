import { FilterX } from 'lucide-react';
import { Button, DatePicker, SearchInput, Select } from '@/components/common';
import { APPOINTMENT_STATUS_OPTIONS } from '../appointmentConstants';
import styles from './AppointmentFilters.module.css';

/**
 * Filter bar shared by the list and calendar views.
 * The calendar navigates by month, so the single-day filter is hidden there.
 */
const AppointmentFilters = ({ query, careTeam, showDate = true }) => {
  const { filters, setFilter, search, setSearch, hasActiveFilters, resetFilters } = query;
  const doctorOptions = careTeam.getDoctorOptions(filters.departmentId);

  const handleDepartmentChange = (event) => {
    const departmentId = event.target.value;
    setFilter('departmentId', departmentId);
    const doctor = careTeam.findDoctor(filters.doctorId);
    if (departmentId && doctor && doctor.departmentId !== departmentId) setFilter('doctorId', '');
  };

  return (
    <div className={styles.bar} role="search" aria-label="Filter appointments">
      <SearchInput
        value={search}
        onChange={setSearch}
        label="Search patient"
        placeholder="Search patient, doctor, ID or reason…"
        className={styles.search}
      />
      {showDate && (
        <DatePicker
          label="Date"
          hideLabel
          value={filters.date}
          onChange={(event) => setFilter('date', event.target.value)}
          containerClassName={styles.filter}
        />
      )}
      <Select
        label="Department"
        hideLabel
        placeholder="All departments"
        options={careTeam.departmentOptions}
        loading={careTeam.loading}
        value={filters.departmentId}
        onChange={handleDepartmentChange}
        containerClassName={styles.filter}
      />
      <Select
        label="Doctor"
        hideLabel
        placeholder="All doctors"
        options={doctorOptions}
        loading={careTeam.loading}
        value={filters.doctorId}
        onChange={(event) => setFilter('doctorId', event.target.value)}
        containerClassName={styles.filter}
      />
      <Select
        label="Status"
        hideLabel
        placeholder="All statuses"
        options={APPOINTMENT_STATUS_OPTIONS}
        value={filters.status}
        onChange={(event) => setFilter('status', event.target.value)}
        containerClassName={styles.filter}
      />
      {hasActiveFilters && (
        <Button variant="ghost" size="sm" icon={FilterX} onClick={resetFilters}>
          Reset
        </Button>
      )}
    </div>
  );
};

export default AppointmentFilters;
