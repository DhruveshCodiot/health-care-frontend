import { lazy } from 'react';
import { matchPath } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS as P } from '@/constants/permissions';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';

/**
 * Authenticated application routes. Every page is code-split with `lazy()`.
 *
 * - `permission` is enforced by <PermissionRoute> (in addition to the API).
 * - `crumb` feeds <Breadcrumb>: a string, or `(params) => string`.
 * - Parent crumbs come from path nesting, so `/patients/:id/edit` renders
 *   Dashboard / Patients / PT-1001 / Edit.
 */
const page = (loader) => lazy(loader);

export const APP_ROUTES = [
  // Platform (super admins only - `platformOnly` and the platform role's
  // `platformPermission` are checked by <PermissionRoute>)
  {
    path: ROUTES.DASHBOARD_TENANTS,
    crumb: 'Tenant Dashboard',
    platformOnly: true,
    platformPermission: PP.DASHBOARD_VIEW,
    Component: page(() => import('@/features/platform/pages/TenantDashboardPage')),
  },
  {
    path: ROUTES.TENANTS,
    crumb: 'Tenants',
    platformOnly: true,
    platformPermission: PP.TENANTS_VIEW,
    Component: page(() => import('@/features/tenants/pages/TenantsPage')),
  },
  {
    path: ROUTES.TENANT_NEW,
    crumb: 'New tenant',
    platformOnly: true,
    platformPermission: PP.TENANTS_CREATE,
    Component: page(() => import('@/features/tenants/pages/TenantCreatePage')),
  },
  {
    path: ROUTES.TENANT_DETAILS,
    crumb: (params) => params.id,
    platformOnly: true,
    platformPermission: PP.TENANTS_VIEW,
    Component: page(() => import('@/features/tenants/pages/TenantDetailsPage')),
  },
  {
    path: ROUTES.PLATFORM_STAFF,
    crumb: 'Platform staff',
    platformOnly: true,
    platformPermission: PP.STAFF_VIEW,
    Component: page(() => import('@/features/platform/pages/PlatformStaffPage')),
  },
  {
    path: ROUTES.PLATFORM_ROLES,
    crumb: 'Roles & permissions',
    platformOnly: true,
    platformPermission: PP.ROLES_VIEW,
    Component: page(() => import('@/features/platform/pages/PlatformRolesPage')),
  },
  {
    path: ROUTES.PLATFORM_ROLE_NEW,
    crumb: 'New role',
    platformOnly: true,
    platformPermission: PP.ROLES_CREATE,
    Component: page(() => import('@/features/platform/pages/PlatformRoleFormPage')),
  },
  {
    // Read-only with roles.view; editable with roles.edit.
    path: ROUTES.PLATFORM_ROLE_DETAILS,
    crumb: (params) => params.id,
    platformOnly: true,
    platformPermission: PP.ROLES_VIEW,
    Component: page(() => import('@/features/platform/pages/PlatformRoleFormPage')),
  },

  {
    path: ROUTES.DASHBOARD,
    crumb: 'Dashboard',
    permission: P.DASHBOARD_READ,
    Component: page(() => import('@/features/dashboard/pages/DashboardPage')),
  },

  // Role dashboards
  {
    path: ROUTES.DASHBOARD_CLINICAL,
    crumb: 'Clinical Dashboard',
    permission: P.DASHBOARD_CLINICAL,
    Component: page(() => import('@/features/dashboards/pages/ClinicalDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_EMERGENCY,
    crumb: 'Emergency Dashboard',
    permission: P.DASHBOARD_EMERGENCY,
    Component: page(() => import('@/features/dashboards/pages/EmergencyDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_DOCTOR,
    crumb: 'Doctor Dashboard',
    permission: P.DASHBOARD_DOCTOR,
    Component: page(() => import('@/features/dashboards/pages/DoctorDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_PATIENT_PORTAL,
    crumb: 'Patient Portal',
    permission: P.DASHBOARD_PATIENT_PORTAL,
    Component: page(() => import('@/features/dashboards/pages/PatientPortalDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_NURSE_STATION,
    crumb: 'Nurse Station',
    permission: P.DASHBOARD_NURSE_STATION,
    Component: page(() => import('@/features/dashboards/pages/NurseStationDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_FRONT_DESK,
    crumb: 'Front Desk',
    permission: P.DASHBOARD_FRONT_DESK,
    Component: page(() => import('@/features/dashboards/pages/FrontDeskDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_BED_MANAGEMENT,
    crumb: 'Bed Management',
    permission: P.DASHBOARD_BED_MANAGEMENT,
    Component: page(() => import('@/features/dashboards/pages/BedManagementDashboardPage')),
  },
  {
    path: ROUTES.DASHBOARD_FINANCE,
    crumb: 'Finance Dashboard',
    permission: P.DASHBOARD_FINANCE,
    Component: page(() => import('@/features/dashboards/pages/FinanceDashboardPage')),
  },

  // Patients
  {
    path: ROUTES.PATIENTS,
    crumb: 'Patients',
    permission: P.PATIENTS_READ,
    Component: page(() => import('@/features/patients/pages/PatientsPage')),
  },
  {
    path: ROUTES.PATIENT_NEW,
    crumb: 'Add Patient',
    permission: P.PATIENTS_WRITE,
    Component: page(() => import('@/features/patients/pages/AddPatientPage')),
  },
  {
    path: ROUTES.PATIENT_DETAILS,
    crumb: (params) => params.id,
    permission: P.PATIENTS_READ,
    Component: page(() => import('@/features/patients/pages/PatientDetailsPage')),
  },
  {
    path: ROUTES.PATIENT_EDIT,
    crumb: 'Edit',
    permission: P.PATIENTS_WRITE,
    Component: page(() => import('@/features/patients/pages/EditPatientPage')),
  },

  // Appointments
  {
    path: ROUTES.APPOINTMENTS,
    crumb: 'Appointments',
    permission: P.APPOINTMENTS_READ,
    Component: page(() => import('@/features/appointments/pages/AppointmentsPage')),
  },
  {
    path: ROUTES.APPOINTMENT_NEW,
    crumb: 'New Appointment',
    permission: P.APPOINTMENTS_WRITE,
    Component: page(() => import('@/features/appointments/pages/AppointmentFormPage')),
  },
  {
    path: ROUTES.APPOINTMENT_DETAILS,
    crumb: (params) => params.id,
    permission: P.APPOINTMENTS_READ,
    Component: page(() => import('@/features/appointments/pages/AppointmentDetailsPage')),
  },
  {
    path: ROUTES.APPOINTMENT_EDIT,
    crumb: 'Edit',
    permission: P.APPOINTMENTS_WRITE,
    Component: page(() => import('@/features/appointments/pages/AppointmentFormPage')),
  },

  // Doctors
  {
    path: ROUTES.DOCTORS,
    crumb: 'Doctors',
    permission: P.DOCTORS_READ,
    Component: page(() => import('@/features/doctors/pages/DoctorsPage')),
  },
  {
    path: ROUTES.DOCTOR_NEW,
    crumb: 'Add Doctor',
    permission: P.DOCTORS_WRITE,
    Component: page(() => import('@/features/doctors/pages/DoctorFormPage')),
  },
  {
    path: ROUTES.DOCTOR_DETAILS,
    crumb: (params) => params.id,
    permission: P.DOCTORS_READ,
    Component: page(() => import('@/features/doctors/pages/DoctorDetailsPage')),
  },
  {
    path: ROUTES.DOCTOR_EDIT,
    crumb: 'Edit',
    permission: P.DOCTORS_WRITE,
    Component: page(() => import('@/features/doctors/pages/DoctorFormPage')),
  },

  // Departments
  {
    path: ROUTES.DEPARTMENTS,
    crumb: 'Departments',
    permission: P.DEPARTMENTS_READ,
    Component: page(() => import('@/features/departments/pages/DepartmentsPage')),
  },
  {
    path: ROUTES.DEPARTMENT_DETAILS,
    crumb: (params) => params.id,
    permission: P.DEPARTMENTS_READ,
    Component: page(() => import('@/features/departments/pages/DepartmentDetailsPage')),
  },

  // Inpatient
  {
    path: ROUTES.ADMISSIONS,
    crumb: 'Admissions',
    permission: P.ADMISSIONS_READ,
    Component: page(() => import('@/features/admissions/pages/AdmissionsPage')),
  },
  {
    path: ROUTES.BEDS,
    crumb: 'Beds',
    permission: P.BEDS_READ,
    Component: page(() => import('@/features/beds/pages/BedsPage')),
  },

  // Services
  {
    path: ROUTES.PHARMACY,
    crumb: 'Pharmacy',
    permission: P.PHARMACY_READ,
    Component: page(() => import('@/features/pharmacy/pages/PharmacyPage')),
  },
  {
    path: ROUTES.LABORATORY,
    crumb: 'Laboratory',
    permission: P.LABORATORY_READ,
    Component: page(() => import('@/features/laboratory/pages/LaboratoryPage')),
  },

  // Billing
  {
    path: ROUTES.BILLING,
    crumb: 'Billing',
    permission: P.BILLING_READ,
    Component: page(() => import('@/features/billing/pages/BillingPage')),
  },
  {
    path: ROUTES.BILLING_INVOICES,
    crumb: 'Invoices',
    permission: P.BILLING_READ,
    Component: page(() => import('@/features/billing/pages/InvoicesPage')),
  },
  {
    path: ROUTES.BILLING_PAYMENTS,
    crumb: 'Payments',
    permission: P.BILLING_READ,
    Component: page(() => import('@/features/billing/pages/PaymentsPage')),
  },

  // Administration
  {
    path: ROUTES.STAFF,
    crumb: 'Staff',
    permission: P.STAFF_READ,
    Component: page(() => import('@/features/staff/pages/StaffPage')),
  },
  // Organization administration: `orgPermission` is the organization's own permission key.
  {
    path: ROUTES.ORG_ROLES,
    crumb: 'Roles',
    orgPermission: OP.ROLES_READ,
    Component: page(() => import('@/features/organization/pages/OrgRolesPage')),
  },
  {
    path: ROUTES.ORG_ROLE_NEW,
    crumb: 'New role',
    orgPermission: OP.ROLES_MANAGE,
    Component: page(() => import('@/features/organization/pages/OrgRoleFormPage')),
  },
  {
    // Read-only with roles.read; editable with roles.manage.
    path: ROUTES.ORG_ROLE_DETAILS,
    crumb: 'Role',
    orgPermission: OP.ROLES_READ,
    Component: page(() => import('@/features/organization/pages/OrgRoleFormPage')),
  },
  {
    path: ROUTES.ORG_CLINICS,
    crumb: 'Clinics',
    orgPermission: OP.ORG_READ,
    Component: page(() => import('@/features/organization/pages/OrgClinicsPage')),
  },
  {
    path: ROUTES.ORG_USERS,
    crumb: 'Users',
    orgPermission: OP.MEMBERS_READ,
    Component: page(() => import('@/features/organization/pages/OrgUsersPage')),
  },
  {
    path: ROUTES.ORG_TEMPLATES,
    crumb: 'Templates',
    orgPermission: OP.TEMPLATES_READ,
    Component: page(() => import('@/features/templates/pages/TemplatesPage')),
  },
  {
    path: ROUTES.ORG_TEMPLATE_NEW,
    crumb: 'New template',
    orgPermission: OP.TEMPLATES_MANAGE,
    Component: page(() => import('@/features/templates/pages/TemplateFormPage')),
  },
  {
    // The Forms tab of Templates; declared before `/admin/templates/:id`.
    path: ROUTES.ORG_FORMS,
    crumb: 'Forms',
    orgPermission: OP.TEMPLATES_READ,
    Component: page(() => import('@/features/templates/forms/pages/FormsRedirectPage')),
  },
  {
    path: ROUTES.ORG_FORM_NEW,
    crumb: 'New form',
    orgPermission: OP.TEMPLATES_MANAGE,
    Component: page(() => import('@/features/templates/forms/pages/FormBuilderPage')),
  },
  {
    path: ROUTES.ORG_FORM_EDIT,
    crumb: 'Edit form',
    orgPermission: OP.TEMPLATES_MANAGE,
    Component: page(() => import('@/features/templates/forms/pages/FormBuilderPage')),
  },
  {
    path: ROUTES.ORG_TEMPLATE_EDIT,
    crumb: 'Edit template',
    orgPermission: OP.TEMPLATES_MANAGE,
    Component: page(() => import('@/features/templates/pages/TemplateFormPage')),
  },
  {
    // Available to every signed-in user.
    path: ROUTES.MESSAGES,
    crumb: 'Messages',
    Component: page(() => import('@/features/messages/pages/MessagesPage')),
  },
  {
    path: ROUTES.REPORTS,
    crumb: 'Reports',
    permission: P.REPORTS_READ,
    Component: page(() => import('@/features/reports/pages/ReportsPage')),
  },
  {
    path: ROUTES.SETTINGS,
    crumb: 'Settings',
    permission: P.SETTINGS_READ,
    Component: page(() => import('@/features/settings/pages/SettingsPage')),
  },
  {
    // Every signed-in user can manage their own profile, password and notifications.
    path: ROUTES.SETTINGS_PROFILE,
    crumb: 'My Profile',
    Component: page(() => import('@/features/settings/pages/ProfilePage')),
  },
  {
    path: ROUTES.SETTINGS_SECURITY,
    crumb: 'Security',
    Component: page(() => import('@/features/settings/pages/SecurityPage')),
  },
  {
    path: ROUTES.SETTINGS_NOTIFICATIONS,
    crumb: 'Notifications',
    Component: page(() => import('@/features/settings/pages/NotificationSettingsPage')),
  },
  {
    // Platform console: read-only with tenants.view; editable with tenants.edit.
    path: ROUTES.SETTINGS_EMAIL,
    crumb: 'Email configuration',
    platformOnly: true,
    platformPermission: PP.TENANTS_VIEW,
    Component: page(() => import('@/features/settings/pages/EmailConfigurationPage')),
  },
];

/** Breadcrumb trail for a pathname, built from APP_ROUTES by path prefix. */
export const getBreadcrumbs = (pathname) => {
  const segments = pathname.split('/').filter(Boolean);
  const trail = [];
  segments.forEach((_, index) => {
    const currentPath = `/${segments.slice(0, index + 1).join('/')}`;
    const route = APP_ROUTES.find((candidate) => matchPath(candidate.path, currentPath));
    if (!route) return;
    const { params } = matchPath(route.path, currentPath);
    const label = typeof route.crumb === 'function' ? route.crumb(params) : route.crumb;
    if (label) trail.push({ label, path: currentPath });
  });
  return trail;
};
