/**
 * Domain statuses and their badge presentation.
 * Badge variants: primary | success | warning | danger | info | neutral | purple
 */

export const PATIENT_STATUS = Object.freeze({
  ADMITTED: 'admitted',
  OUTPATIENT: 'outpatient',
  DISCHARGED: 'discharged',
  CRITICAL: 'critical',
  UNDER_OBSERVATION: 'under_observation',
});

export const APPOINTMENT_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  CONFIRMED: 'confirmed',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
});

export const DOCTOR_STATUS = Object.freeze({
  AVAILABLE: 'available',
  IN_SURGERY: 'in_surgery',
  ON_LEAVE: 'on_leave',
  OFF_DUTY: 'off_duty',
});

export const BED_STATUS = Object.freeze({
  AVAILABLE: 'available',
  OCCUPIED: 'occupied',
  RESERVED: 'reserved',
  MAINTENANCE: 'maintenance',
  CLEANING: 'cleaning',
});

export const ADMISSION_STATUS = Object.freeze({
  ADMITTED: 'admitted',
  DISCHARGED: 'discharged',
  TRANSFERRED: 'transferred',
});

export const LAB_STATUS = Object.freeze({
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  CRITICAL: 'critical',
  CANCELLED: 'cancelled',
});

export const INVOICE_STATUS = Object.freeze({
  PAID: 'paid',
  PENDING: 'pending',
  PARTIAL: 'partial',
  OVERDUE: 'overdue',
  REFUNDED: 'refunded',
  CANCELLED: 'cancelled',
});

export const PAYMENT_STATUS = Object.freeze({
  SUCCESS: 'success',
  PENDING: 'pending',
  FAILED: 'failed',
  REFUNDED: 'refunded',
});

export const CLAIM_STATUS = Object.freeze({
  SUBMITTED: 'submitted',
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const STOCK_STATUS = Object.freeze({
  IN_STOCK: 'in_stock',
  LOW_STOCK: 'low_stock',
  OUT_OF_STOCK: 'out_of_stock',
  EXPIRED: 'expired',
  EXPIRING_SOON: 'expiring_soon',
});

export const STAFF_STATUS = Object.freeze({
  ACTIVE: 'active',
  ON_LEAVE: 'on_leave',
  INACTIVE: 'inactive',
});

/** Single lookup used by <StatusBadge status="..." />. */
export const STATUS_META = Object.freeze({
  // Patients
  admitted: { label: 'Admitted', variant: 'primary' },
  outpatient: { label: 'Outpatient', variant: 'info' },
  discharged: { label: 'Discharged', variant: 'success' },
  critical: { label: 'Critical', variant: 'danger' },
  under_observation: { label: 'Observation', variant: 'warning' },

  // Appointments
  scheduled: { label: 'Scheduled', variant: 'info' },
  confirmed: { label: 'Confirmed', variant: 'primary' },
  completed: { label: 'Completed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
  no_show: { label: 'No Show', variant: 'danger' },

  // Doctors / staff
  available: { label: 'Available', variant: 'success' },
  in_surgery: { label: 'In Surgery', variant: 'warning' },
  on_leave: { label: 'On Leave', variant: 'neutral' },
  off_duty: { label: 'Off Duty', variant: 'neutral' },
  active: { label: 'Active', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'neutral' },
  // Platform tenants
  invited: { label: 'Invited', variant: 'info' },
  suspended: { label: 'Suspended', variant: 'danger' },

  // Beds
  occupied: { label: 'Occupied', variant: 'primary' },
  reserved: { label: 'Reserved', variant: 'purple' },
  maintenance: { label: 'Maintenance', variant: 'warning' },
  cleaning: { label: 'Cleaning', variant: 'info' },

  // Admissions
  transferred: { label: 'Transferred', variant: 'purple' },

  // Laboratory
  pending: { label: 'Pending', variant: 'warning' },
  processing: { label: 'Processing', variant: 'info' },

  // Billing
  paid: { label: 'Paid', variant: 'success' },
  partial: { label: 'Partial', variant: 'info' },
  overdue: { label: 'Overdue', variant: 'danger' },
  refunded: { label: 'Refunded', variant: 'purple' },
  success: { label: 'Success', variant: 'success' },
  submitted: { label: 'Submitted', variant: 'info' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
  failed: { label: 'Failed', variant: 'danger' },

  // Pharmacy stock
  in_stock: { label: 'In Stock', variant: 'success' },
  low_stock: { label: 'Low Stock', variant: 'warning' },
  out_of_stock: { label: 'Out of Stock', variant: 'danger' },
  expired: { label: 'Expired', variant: 'danger' },
  expiring_soon: { label: 'Expiring Soon', variant: 'warning' },
});

/** Convert a status map into `<Select>` options. */
export const toStatusOptions = (statusMap) =>
  Object.values(statusMap).map((value) => ({
    value,
    label: STATUS_META[value]?.label ?? value,
  }));

export const GENDER_OPTIONS = Object.freeze([
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
]);

export const BLOOD_GROUP_OPTIONS = Object.freeze(
  ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((value) => ({ value, label: value })),
);
