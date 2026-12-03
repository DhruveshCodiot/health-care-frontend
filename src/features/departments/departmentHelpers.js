import { STATUS_META } from '@/constants/status';
import { formatDate } from '@/utils/formatDate';
import { humanize, percentage } from '@/utils/helpers';

const labelFor = (status) => STATUS_META[status]?.label ?? humanize(status);

/** Hospital-wide totals for the summary StatCards. */
export const summarizeDepartments = (departments = []) => {
  const totals = departments.reduce(
    (acc, department) => ({
      beds: acc.beds + (department.totalBeds ?? 0),
      occupied: acc.occupied + (department.occupiedBeds ?? 0),
      available: acc.available + (department.availableBeds ?? 0),
      doctors: acc.doctors + (department.doctorsCount ?? 0),
      patients: acc.patients + (department.patientsCount ?? 0),
    }),
    { beds: 0, occupied: 0, available: 0, doctors: 0, patients: 0 },
  );
  return {
    departments: departments.length,
    inpatientDepartments: departments.filter((department) => department.totalBeds > 0).length,
    ...totals,
    occupancyRate: percentage(totals.occupied, totals.beds, 1),
  };
};

export const filterDepartments = (departments = [], search = '') => {
  const term = search.trim().toLowerCase();
  if (!term) return departments;
  return departments.filter((department) =>
    [department.name, department.code, department.headDoctorName, department.floor].some((value) =>
      String(value ?? '')
        .toLowerCase()
        .includes(term),
    ),
  );
};

/** Bed list -> per-status counts for the donut/legend (zero rows dropped). */
export const summarizeBeds = (beds = []) => {
  const counts = beds.reduce((acc, bed) => {
    acc[bed.status] = (acc[bed.status] ?? 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts)
    .map(([status, count]) => ({ status, name: labelFor(status), value: count }))
    .sort((a, b) => b.value - a.value);
};

/**
 * Pin each status to a fixed palette slot (by its position in the status map) so a colour
 * always means the same status, even when zero-count slices are dropped.
 */
export const colorByStatus = (slices, statusMap, palette) => {
  const order = Object.values(statusMap);
  return slices.map((slice) => ({
    ...slice,
    color: palette[Math.max(order.indexOf(slice.status), 0) % palette.length],
  }));
};

/** Shape `/departments/:id/stats` for the chart components. */
export const buildDepartmentCharts = (stats) => {
  if (!stats) return null;
  const hasBeds = (stats.summary?.totalBeds ?? 0) > 0;
  return {
    hasBeds,
    activity: stats.monthlyActivity ?? [],
    activitySeries: hasBeds
      ? [
          { key: 'admissions', label: 'Admissions' },
          { key: 'discharges', label: 'Discharges' },
        ]
      : [{ key: 'outpatientVisits', label: 'Outpatient visits' }],
    bedStatus: (stats.bedStatus ?? [])
      .filter((entry) => entry.count > 0)
      .map((entry) => ({ status: entry.status, name: labelFor(entry.status), value: entry.count })),
    appointmentsByType: (stats.appointmentsByType ?? []).map((entry) => ({
      type: entry.type,
      count: entry.count,
    })),
    appointmentsByStatus: (stats.appointmentsByStatus ?? [])
      .filter((entry) => entry.count > 0)
      .map((entry) => ({ status: entry.status, name: labelFor(entry.status), value: entry.count })),
    patientsByStatus: (stats.patientsByStatus ?? [])
      .filter((entry) => entry.count > 0)
      .map((entry) => ({ status: entry.status, name: labelFor(entry.status), value: entry.count })),
    totalAppointments: (stats.appointmentsByType ?? []).reduce(
      (sum, entry) => sum + entry.count,
      0,
    ),
  };
};

export const formatMonth = (value) => formatDate(value, 'monthYear');

/** StatCard tone for an occupancy percentage (matches ProgressBar `variant="auto"` thresholds). */
export const occupancyTone = (rate) => {
  if (rate >= 90) return 'danger';
  if (rate >= 75) return 'warning';
  return 'success';
};
