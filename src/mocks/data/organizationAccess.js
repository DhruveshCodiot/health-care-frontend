/**
 * Organization permissions and default roles, as the API serves them
 * (GET /platform/permissions, GET /permissions, GET /platform/role-templates).
 * Used by the mock API only.
 */

/** [key, groupKey, group label, permission label, alwaysEnabled] */
const CATALOGUE = [
  [
    'org.profile.read',
    'administration',
    'Administration',
    'View the organization and clinics',
    true,
  ],
  [
    'org.profile.manage',
    'administration',
    'Administration',
    'Edit the organization and clinics',
    true,
  ],
  ['settings.manage', 'administration', 'Administration', 'Manage organization settings', true],
  ['members.read', 'administration', 'Administration', 'View staff', true],
  ['members.create', 'administration', 'Administration', 'Add staff', true],
  ['members.manage', 'administration', 'Administration', 'Change staff access and accounts', true],
  ['roles.read', 'administration', 'Administration', 'View roles', true],
  ['roles.manage', 'administration', 'Administration', 'Create and edit roles', true],
  ['sessions.manage', 'administration', 'Administration', "End other people's sessions", true],
  ['audit.read', 'administration', 'Administration', 'Read the audit trail', true],
  ['patients.demographics.read', 'patients', 'Patients', 'View patient demographics', false],
  ['patients.demographics.write', 'patients', 'Patients', 'Edit patient demographics', false],
  ['patients.history.write', 'patients', 'Patients', 'Record patient history', false],
  ['patients.clinical.read', 'clinical', 'Clinical records', 'Read clinical notes', false],
  ['patients.clinical.write', 'clinical', 'Clinical records', 'Write clinical notes', false],
  ['intake.manage', 'intake', 'Intake & benefits', 'Manage patient intake', false],
  ['benefits.manage', 'intake', 'Intake & benefits', 'Verify insurance benefits', false],
  ['schedule.read', 'scheduling', 'Scheduling', 'View the schedule', false],
  ['schedule.write', 'scheduling', 'Scheduling', 'Book, move and cancel appointments', false],
  ['templates.read', 'templates', 'Templates & codes', 'Use note templates', false],
  ['templates.manage', 'templates', 'Templates & codes', 'Manage note templates', false],
  ['codes.favorites.manage', 'templates', 'Templates & codes', 'Manage favorite codes', false],
  ['exports.run', 'exports', 'Exports', 'Run data exports', false],
];

export const ORG_PERMISSION_CATALOGUE = CATALOGUE.map(
  ([key, groupKey, group, label, alwaysEnabled]) => ({
    key,
    group,
    groupKey,
    label,
    alwaysEnabled,
  }),
);

export const ORG_PERMISSION_KEYS = ORG_PERMISSION_CATALOGUE.map((item) => item.key);
export const ADMIN_PERMISSIONS = ORG_PERMISSION_CATALOGUE.filter((item) => item.alwaysEnabled).map(
  (item) => item.key,
);
export const FEATURE_PERMISSIONS = ORG_PERMISSION_CATALOGUE.filter(
  (item) => !item.alwaysEnabled,
).map((item) => item.key);

/** Feature permissions + Administration (always on), in catalogue order. */
export const withAdministration = (features = []) =>
  ORG_PERMISSION_KEYS.filter((key) => ADMIN_PERMISSIONS.includes(key) || features.includes(key));

/** The roles every new organization starts with. */
export const ROLE_TEMPLATES = [
  {
    code: 'owner',
    name: 'Owner',
    description: 'Runs the organization: every permission it has.',
    locked: true,
    permissions: [...ORG_PERMISSION_KEYS],
  },
  {
    code: 'clinic_manager',
    name: 'Clinic Manager',
    description: 'Front office, staff and scheduling for their clinics.',
    locked: false,
    permissions: [
      'org.profile.read',
      'members.read',
      'members.create',
      'members.manage',
      'roles.read',
      'sessions.manage',
      'audit.read',
      'patients.demographics.read',
      'patients.demographics.write',
      'intake.manage',
      'benefits.manage',
      'schedule.read',
      'schedule.write',
      'templates.read',
      'exports.run',
    ],
  },
  {
    code: 'doctor',
    name: 'Doctor',
    description: 'Clinicians: patients, notes and their schedule.',
    locked: false,
    permissions: [
      'org.profile.read',
      'patients.demographics.read',
      'patients.demographics.write',
      'patients.history.write',
      'patients.clinical.read',
      'patients.clinical.write',
      'intake.manage',
      'schedule.read',
      'schedule.write',
      'templates.read',
      'codes.favorites.manage',
    ],
  },
];
