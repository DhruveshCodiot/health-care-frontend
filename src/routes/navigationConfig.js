import {
  Activity,
  BarChart3,
  ConciergeBell,
  HeartPulse,
  Siren,
  Syringe,
  Wallet,
  BedDouble,
  Building2,
  CalendarDays,
  CreditCard,
  FlaskConical,
  LayoutDashboard,
  MessageSquare,
  Pill,
  Settings,
  Stethoscope,
  UserCog,
  Users,
  ClipboardList,
  Network,
  Gauge,
  ShieldCheck,
  UsersRound,
  KeyRound,
  MapPinned,
  UserRoundCog,
  LayoutTemplate,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS as P } from '@/constants/permissions';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';

/**
 * Sidebar navigation, grouped into sections. Items are filtered by `permission` at render
 * time (see `filterNavigationByPermission`). Routes are protected separately.
 */
export const NAVIGATION = [
  {
    // Platform administration: super admins only (`platformOnly`), and each item needs its
    // platform permission (`platformPermission`) from the staff member's platform role.
    section: 'Platform',
    items: [
      {
        key: 'tenants',
        label: 'Tenants',
        path: ROUTES.TENANTS,
        icon: Network,
        platformOnly: true,
        platformPermission: PP.TENANTS_VIEW,
      },
      {
        key: 'platform-staff',
        label: 'Platform staff',
        path: ROUTES.PLATFORM_STAFF,
        icon: UsersRound,
        platformOnly: true,
        platformPermission: PP.STAFF_VIEW,
      },
      {
        key: 'platform-roles',
        label: 'Roles & permissions',
        path: ROUTES.PLATFORM_ROLES,
        icon: ShieldCheck,
        platformOnly: true,
        platformPermission: PP.ROLES_VIEW,
      },
    ],
  },
  {
    section: 'Dashboards',
    collapsible: true,
    items: [
      {
        key: 'dash-tenants',
        label: 'Tenants',
        path: ROUTES.DASHBOARD_TENANTS,
        icon: Gauge,
        platformOnly: true,
        platformPermission: PP.DASHBOARD_VIEW,
      },
      {
        key: 'dashboard',
        label: 'Overview',
        path: ROUTES.DASHBOARD,
        icon: LayoutDashboard,
        permission: P.DASHBOARD_READ,
      },
      {
        key: 'dash-clinical',
        label: 'Clinical',
        path: ROUTES.DASHBOARD_CLINICAL,
        icon: Activity,
        permission: P.DASHBOARD_CLINICAL,
      },
      {
        key: 'dash-emergency',
        label: 'Emergency',
        path: ROUTES.DASHBOARD_EMERGENCY,
        icon: Siren,
        permission: P.DASHBOARD_EMERGENCY,
      },
      {
        key: 'dash-doctor',
        label: 'Doctor',
        path: ROUTES.DASHBOARD_DOCTOR,
        icon: Stethoscope,
        permission: P.DASHBOARD_DOCTOR,
      },
      {
        key: 'dash-patient-portal',
        label: 'Patient Portal',
        path: ROUTES.DASHBOARD_PATIENT_PORTAL,
        icon: HeartPulse,
        permission: P.DASHBOARD_PATIENT_PORTAL,
      },
      {
        key: 'dash-nurse-station',
        label: 'Nurse Station',
        path: ROUTES.DASHBOARD_NURSE_STATION,
        icon: Syringe,
        permission: P.DASHBOARD_NURSE_STATION,
      },
      {
        key: 'dash-front-desk',
        label: 'Front Desk',
        path: ROUTES.DASHBOARD_FRONT_DESK,
        icon: ConciergeBell,
        permission: P.DASHBOARD_FRONT_DESK,
      },
      {
        key: 'dash-bed-management',
        label: 'Bed Management',
        path: ROUTES.DASHBOARD_BED_MANAGEMENT,
        icon: BedDouble,
        permission: P.DASHBOARD_BED_MANAGEMENT,
      },
      {
        key: 'dash-finance',
        label: 'Finance',
        path: ROUTES.DASHBOARD_FINANCE,
        icon: Wallet,
        permission: P.DASHBOARD_FINANCE,
      },
    ],
  },
  {
    section: 'Clinical',
    items: [
      {
        key: 'patients',
        label: 'Patients',
        path: ROUTES.PATIENTS,
        icon: Users,
        permission: P.PATIENTS_READ,
      },
      {
        key: 'appointments',
        label: 'Appointments',
        path: ROUTES.APPOINTMENTS,
        icon: CalendarDays,
        permission: P.APPOINTMENTS_READ,
      },
      {
        key: 'doctors',
        label: 'Doctors',
        path: ROUTES.DOCTORS,
        icon: Stethoscope,
        permission: P.DOCTORS_READ,
      },
      {
        key: 'departments',
        label: 'Departments',
        path: ROUTES.DEPARTMENTS,
        icon: Building2,
        permission: P.DEPARTMENTS_READ,
      },
      {
        key: 'admissions',
        label: 'Admissions',
        path: ROUTES.ADMISSIONS,
        icon: ClipboardList,
        permission: P.ADMISSIONS_READ,
      },
      { key: 'beds', label: 'Beds', path: ROUTES.BEDS, icon: BedDouble, permission: P.BEDS_READ },
    ],
  },
  {
    section: 'Services',
    items: [
      {
        key: 'pharmacy',
        label: 'Pharmacy',
        path: ROUTES.PHARMACY,
        icon: Pill,
        permission: P.PHARMACY_READ,
      },
      {
        key: 'laboratory',
        label: 'Laboratory',
        path: ROUTES.LABORATORY,
        icon: FlaskConical,
        permission: P.LABORATORY_READ,
      },
    ],
  },
  {
    section: 'Finance',
    items: [
      {
        key: 'billing',
        label: 'Billing',
        path: ROUTES.BILLING,
        icon: CreditCard,
        permission: P.BILLING_READ,
        children: [
          {
            key: 'billing-overview',
            label: 'Overview',
            path: ROUTES.BILLING,
            permission: P.BILLING_READ,
            end: true,
          },
          {
            key: 'billing-invoices',
            label: 'Invoices',
            path: ROUTES.BILLING_INVOICES,
            permission: P.BILLING_READ,
          },
          {
            key: 'billing-payments',
            label: 'Payments',
            path: ROUTES.BILLING_PAYMENTS,
            permission: P.BILLING_READ,
          },
        ],
      },
    ],
  },
  {
    section: 'Administration',
    items: [
      { key: 'staff', label: 'Staff', path: ROUTES.STAFF, icon: UserCog, permission: P.STAFF_READ },
      // The organization's own access: `orgPermission` is checked against its permissions.
      {
        key: 'org-roles',
        label: 'Roles',
        path: ROUTES.ORG_ROLES,
        icon: KeyRound,
        orgPermission: OP.ROLES_READ,
      },
      {
        key: 'org-clinics',
        label: 'Clinics',
        path: ROUTES.ORG_CLINICS,
        icon: MapPinned,
        orgPermission: OP.ORG_READ,
      },
      {
        key: 'org-users',
        label: 'Users',
        path: ROUTES.ORG_USERS,
        icon: UserRoundCog,
        orgPermission: OP.MEMBERS_READ,
      },
      {
        key: 'org-templates',
        label: 'Templates',
        path: ROUTES.ORG_TEMPLATES,
        icon: LayoutTemplate,
        orgPermission: OP.TEMPLATES_READ,
      },
      {
        key: 'reports',
        label: 'Reports',
        path: ROUTES.REPORTS,
        icon: BarChart3,
        permission: P.REPORTS_READ,
      },
      {
        key: 'settings',
        label: 'Settings',
        path: ROUTES.SETTINGS,
        icon: Settings,
        permission: P.SETTINGS_READ,
        children: [
          {
            key: 'settings-general',
            label: 'General',
            path: ROUTES.SETTINGS,
            permission: P.SETTINGS_READ,
            end: true,
          },
          { key: 'settings-profile', label: 'Profile', path: ROUTES.SETTINGS_PROFILE },
          { key: 'settings-security', label: 'Security', path: ROUTES.SETTINGS_SECURITY },
          {
            key: 'settings-notifications',
            label: 'Notifications',
            path: ROUTES.SETTINGS_NOTIFICATIONS,
          },
          {
            key: 'settings-email',
            label: 'Email configuration',
            path: ROUTES.SETTINGS_EMAIL,
            platformOnly: true,
            platformPermission: PP.TENANTS_VIEW,
          },
        ],
      },
    ],
  },
  {
    section: 'Apps',
    collapsible: true,
    items: [
      // Every signed-in user can message colleagues.
      { key: 'messages', label: 'Messages', path: ROUTES.MESSAGES, icon: MessageSquare },
    ],
  },
];

/** Flat list of navigable pages (used by the command palette). */
export const flattenNavigation = (sections) =>
  sections.flatMap(({ section, items }) =>
    items.flatMap((item) =>
      item.children
        ? item.children.map((child) => ({
            ...child,
            label:
              child.label === 'Overview' || child.label === 'General'
                ? `${item.label} ${child.label}`
                : child.label,
            icon: item.icon,
            section,
          }))
        : [{ ...item, section }],
    ),
  );
