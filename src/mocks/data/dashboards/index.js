import { buildBedManagementDashboard } from './bedManagement';
import { buildClinicalDashboard } from './clinical';
import { buildDoctorDashboard } from './doctor';
import { buildEmergencyDashboard } from './emergency';
import { buildFinanceDashboard } from './finance';
import { buildFrontDeskDashboard } from './frontDesk';
import { buildNurseStationDashboard } from './nurseStation';
import { buildPatientPortalDashboard } from './patientPortal';

/**
 * Role dashboard builders keyed by `:type` (see DASHBOARD_TYPES).
 * Each builder: `(searchParams: URLSearchParams, user: object) => payload`.
 * Builders may throw `{ status, message, errors? }` to return an error response.
 */
export const DASHBOARD_BUILDERS = {
  clinical: buildClinicalDashboard,
  emergency: buildEmergencyDashboard,
  doctor: buildDoctorDashboard,
  'patient-portal': buildPatientPortalDashboard,
  'nurse-station': buildNurseStationDashboard,
  'front-desk': buildFrontDeskDashboard,
  'bed-management': buildBedManagementDashboard,
  finance: buildFinanceDashboard,
};
