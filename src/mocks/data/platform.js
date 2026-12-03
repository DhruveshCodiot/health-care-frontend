import {
  ALL_PLATFORM_PERMISSIONS,
  combinePlatformPermissions,
  normalizePlatformPermissions,
} from '@/constants/platformPermissions';
import { db } from '../db';
import { daysFromNow } from '../random';

/**
 * Platform console roles and staff (super-admin workspace). `PR-1001` is the built-in
 * Super Admin role: every permission, can't be edited, deactivated or deleted.
 */
export const SYSTEM_ROLE_ID = 'PR-1001';
/** The platform owner (superadmin@flowehr.test): can't be deleted, deactivated or demoted. */
export const OWNER_STAFF_ID = 'PS-1001';

const VIEW_ALL = ALL_PLATFORM_PERMISSIONS.filter((permission) => permission.endsWith('.view'));

const role = (id, name, description, permissions, status, day) => {
  const createdAt = daysFromNow(day, 9, 0);
  return {
    id,
    name,
    description,
    permissions: normalizePlatformPermissions(permissions),
    status,
    system: id === SYSTEM_ROLE_ID,
    createdAt,
    updatedAt: createdAt,
  };
};

export const platformRoles = [
  role(
    SYSTEM_ROLE_ID,
    'Super Admin',
    'Full access to the platform console. Built in.',
    ALL_PLATFORM_PERMISSIONS,
    'active',
    -260,
  ),
  role(
    'PR-1002',
    'Platform Admin',
    'Runs tenants and the platform team; can see roles but not change them.',
    ALL_PLATFORM_PERMISSIONS.filter(
      (permission) => !permission.startsWith('roles.') || permission === 'roles.view',
    ),
    'active',
    -250,
  ),
  role(
    'PR-1003',
    'Onboarding Specialist',
    'Sets up new organizations: tenants, clinics and module access.',
    [
      'dashboard.view',
      'tenants.view',
      'tenants.create',
      'tenants.edit',
      'clinics.view',
      'clinics.create',
      'clinics.edit',
      'modules.view',
      'modules.edit',
    ],
    'active',
    -200,
  ),
  role(
    'PR-1004',
    'Support Agent',
    'Helps tenants day to day: read-only access plus suspend / reactivate.',
    ['dashboard.view', 'tenants.view', 'tenants.status', 'clinics.view', 'modules.view'],
    'active',
    -180,
  ),
  role(
    'PR-1005',
    'Auditor',
    'Read-only access to everything in the platform console.',
    VIEW_ALL,
    'active',
    -120,
  ),
  role(
    'PR-1006',
    'Billing Analyst',
    'Tenant usage for invoicing. Paused until billing moves to the platform.',
    ['dashboard.view', 'tenants.view', 'clinics.view'],
    'inactive',
    -60,
  ),
];

const staff = (
  id,
  name,
  email,
  roleId,
  status,
  title,
  phone,
  day,
  lastActiveDays,
  extraPermissions = [],
) => {
  const createdAt = daysFromNow(day, 10, 0);
  return {
    id,
    name,
    email,
    phone,
    title,
    roleId,
    // Granted to this person on top of their role.
    extraPermissions,
    status,
    createdAt,
    updatedAt: createdAt,
    lastActiveAt:
      status === 'active' && lastActiveDays !== null
        ? daysFromNow(-lastActiveDays, 9 + (lastActiveDays % 8), 15)
        : null,
  };
};

/** Demo sign-ins exist for the owner, support@ and onboarding@ (see mocks/auth/authMock.js). */
export const platformStaff = [
  staff(
    OWNER_STAFF_ID,
    'Morgan Demo-Superadmin',
    'superadmin@flowehr.test',
    'PR-1001',
    'active',
    'Platform owner',
    '+1 555 010 0001',
    -260,
    0,
  ),
  staff(
    'PS-1002',
    'Hannah Brooks',
    'hannah.brooks@flowehr.test',
    'PR-1002',
    'active',
    'Head of operations',
    '+1 555 010 0002',
    -240,
    1,
  ),
  staff(
    'PS-1003',
    'Owen Onboarding',
    'onboarding@flowehr.test',
    'PR-1003',
    'active',
    'Onboarding lead',
    '+1 555 010 0003',
    -190,
    0,
  ),
  staff(
    'PS-1004',
    'Sofia Support',
    'support@flowehr.test',
    'PR-1004',
    'active',
    'Support engineer',
    '+1 555 010 0004',
    -170,
    2,
  ),
  staff(
    'PS-1005',
    'Ravi Kapoor',
    'ravi.kapoor@flowehr.test',
    'PR-1003',
    'active',
    'Implementation consultant',
    '+91 98200 11223',
    -150,
    3,
  ),
  staff(
    'PS-1006',
    'Elena Petrova',
    'elena.petrova@flowehr.test',
    'PR-1004',
    'active',
    'Senior support engineer',
    '',
    -110,
    6,
    // Support Agent + can change clinic limits and module access
    ['clinics.edit', 'modules.edit'],
  ),
  staff(
    'PS-1007',
    'Marcus Lee',
    'marcus.lee@flowehr.test',
    'PR-1005',
    'active',
    'Compliance auditor',
    '',
    -90,
    12,
  ),
  staff(
    'PS-1008',
    'Aisha Bello',
    'aisha.bello@flowehr.test',
    'PR-1004',
    'inactive',
    'Support engineer',
    '+44 20 7946 0018',
    -80,
    null,
  ),
  staff(
    'PS-1009',
    'Tom Becker',
    'tom.becker@flowehr.test',
    'PR-1006',
    'inactive',
    'Billing analyst',
    '',
    -55,
    null,
  ),
];

db.platformRoles = platformRoles;
db.platformStaff = platformStaff;

/**
 * The staff member, their role and effective permissions (role + extra) for an email -
 * used by the sign-in mock.
 */
export const findPlatformAccess = (email) => {
  const member = platformStaff.find((item) => item.email === String(email).toLowerCase());
  if (!member) return null;
  const memberRole = platformRoles.find((item) => item.id === member.roleId) ?? null;
  return {
    member,
    role: memberRole,
    permissions: combinePlatformPermissions(memberRole?.permissions, member.extraPermissions),
  };
};
