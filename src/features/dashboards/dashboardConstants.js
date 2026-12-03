/** Role dashboard identifiers - also the `:type` segment of `GET /dashboards/:type`. */
export const DASHBOARD_TYPES = Object.freeze({
  CLINICAL: 'clinical',
  EMERGENCY: 'emergency',
  DOCTOR: 'doctor',
  PATIENT_PORTAL: 'patient-portal',
  NURSE_STATION: 'nurse-station',
  FRONT_DESK: 'front-desk',
  BED_MANAGEMENT: 'bed-management',
  FINANCE: 'finance',
});

/** Live boards refresh themselves; ms between background refreshes. */
export const DASHBOARD_REFRESH_MS = Object.freeze({
  DEFAULT: 60_000,
  LIVE: 30_000,
});
