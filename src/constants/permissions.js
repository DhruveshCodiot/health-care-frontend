/**
 * Permission keys follow `<resource>.<action>`.
 * Frontend checks are UX only - the backend must enforce every permission.
 */
export const PERMISSIONS = Object.freeze({
  ALL: '*',

  DASHBOARD_READ: 'dashboard.read',
  DASHBOARD_CLINICAL: 'dashboard.clinical',
  DASHBOARD_EMERGENCY: 'dashboard.emergency',
  DASHBOARD_DOCTOR: 'dashboard.doctor',
  DASHBOARD_PATIENT_PORTAL: 'dashboard.patient_portal',
  DASHBOARD_NURSE_STATION: 'dashboard.nurse_station',
  DASHBOARD_FRONT_DESK: 'dashboard.front_desk',
  DASHBOARD_BED_MANAGEMENT: 'dashboard.bed_management',
  DASHBOARD_FINANCE: 'dashboard.finance',

  PATIENTS_READ: 'patients.read',
  PATIENTS_WRITE: 'patients.write',
  PATIENTS_DELETE: 'patients.delete',

  APPOINTMENTS_READ: 'appointments.read',
  APPOINTMENTS_WRITE: 'appointments.write',
  APPOINTMENTS_DELETE: 'appointments.delete',

  DOCTORS_READ: 'doctors.read',
  DOCTORS_WRITE: 'doctors.write',
  DOCTORS_DELETE: 'doctors.delete',

  DEPARTMENTS_READ: 'departments.read',
  DEPARTMENTS_WRITE: 'departments.write',

  ADMISSIONS_READ: 'admissions.read',
  ADMISSIONS_WRITE: 'admissions.write',

  BEDS_READ: 'beds.read',
  BEDS_WRITE: 'beds.write',

  PHARMACY_READ: 'pharmacy.read',
  PHARMACY_WRITE: 'pharmacy.write',

  LABORATORY_READ: 'laboratory.read',
  LABORATORY_WRITE: 'laboratory.write',

  BILLING_READ: 'billing.read',
  BILLING_WRITE: 'billing.write',
  BILLING_DELETE: 'billing.delete',

  STAFF_READ: 'staff.read',
  STAFF_WRITE: 'staff.write',

  REPORTS_READ: 'reports.read',

  SETTINGS_READ: 'settings.read',
  SETTINGS_WRITE: 'settings.write',
});
