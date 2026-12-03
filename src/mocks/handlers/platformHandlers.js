import { http } from 'msw';
import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_MODULES,
  combinePlatformPermissions,
  extraPlatformPermissions,
  normalizePlatformPermissions,
} from '@/constants/platformPermissions';
import { db } from '../db';
import {
  apiError,
  apiUrl,
  badRequest,
  isAuthorized,
  latency,
  nextId,
  ok,
  queryCollection,
  unauthorized,
} from '../utils';
import { ORG_PERMISSION_CATALOGUE } from '../data/organizationAccess';
import { phoneError, phonesView, storePhones } from './locationHandlers';
// Registers db.platformRoles / db.platformStaff, and db.tenants for the dashboard.
import { OWNER_STAFF_ID, SYSTEM_ROLE_ID } from '../data/platform';
import '../data/tenants';

/**
 * Platform console roles, staff and dashboard, in the real API's paths and shapes
 * (`{ data, message, meta }`, errors `{ error: { code, message, details } }`). Used by tests
 * and the offline mock-auth mode. Stored staff keep `name` / `roleId` / `active|inactive`;
 * the views below turn them into the API's `fullName` / `role` / `active|suspended`.
 */
const ROLES = '/platform/roles';
const STAFF = '/platform/staff';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const blank = (value) => value === undefined || value === null || String(value).trim() === '';
const now = () => new Date().toISOString();

const denied = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};
const missing = () => apiError(404, 'not_found', 'Not found in your organization');

/* ------------------------------------------------------------------ roles */

const findRole = (id) => db.platformRoles.find((role) => role.id === id);
const staffWithRole = (roleId) => db.platformStaff.filter((member) => member.roleId === roleId);

const toRoleView = (role) => {
  const members = staffWithRole(role.id);
  return {
    id: role.id,
    name: role.name,
    description: role.description ?? '',
    permissions: role.permissions,
    status: role.status,
    system: Boolean(role.system),
    staffCount: members.length,
    activeStaffCount: members.filter((member) => member.status === 'active').length,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
};

const roleDetails = (payload, { partial = false, existing } = {}) => {
  const details = [];
  if (!partial || payload.name !== undefined) {
    const name = String(payload.name ?? '').trim();
    if (name.length < 2 || name.length > 40) details.push('name must be 2-40 characters');
  }
  if (String(payload.description ?? '').length > 160)
    details.push('description must be at most 160 characters');
  if (!partial || payload.permissions !== undefined) {
    const list = payload.permissions;
    if (!Array.isArray(list) || list.length === 0)
      details.push('permissions must contain at least 1 element');
    else if (list.some((key) => !ALL_PLATFORM_PERMISSIONS.includes(key)))
      details.push('permissions must be platform permissions');
  }
  if (details.length) return badRequest(details);
  const name = payload.name?.trim();
  if (
    name &&
    db.platformRoles.some(
      (role) => role.id !== existing?.id && role.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return apiError(409, 'role_exists', 'A role with this name already exists');
  return null;
};

const locked = (role) =>
  role.system ? apiError(403, 'role_locked', 'The Super Admin role cannot be changed') : null;

const roleHandlers = [
  http.get(apiUrl('/platform/console-permissions'), async ({ request }) => {
    const error = await denied(request);
    return (
      error ??
      ok(
        PLATFORM_MODULES.map(({ key, label, description, actions }) => ({
          module: key,
          label,
          description,
          actions,
        })),
      )
    );
  }),

  http.get(apiUrl(ROLES), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const { data, meta } = queryCollection(
      db.platformRoles.map(toRoleView),
      new URL(request.url).searchParams,
      {
        searchFields: ['name', 'description'],
        filterFields: ['status'],
        defaultSort: { field: 'createdAt', order: 'asc' },
      },
    );
    return ok(data, { meta, message: 'Platform roles' });
  }),

  http.get(apiUrl(`${ROLES}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const role = findRole(params.id);
    return role ? ok(toRoleView(role)) : missing();
  }),

  http.post(apiUrl(ROLES), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const payload = await request.json();
    const problem = roleDetails(payload);
    if (problem) return problem;
    const time = now();
    const role = {
      id: nextId(db.platformRoles, 'PR-', 1000),
      name: payload.name.trim(),
      description: String(payload.description ?? '').trim(),
      permissions: normalizePlatformPermissions(payload.permissions),
      status: 'active',
      system: false,
      createdAt: time,
      updatedAt: time,
    };
    db.platformRoles.push(role);
    return ok(toRoleView(role), { status: 201, message: 'Platform role created' });
  }),

  http.patch(apiUrl(`${ROLES}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const role = findRole(params.id);
    if (!role) return missing();
    const isLocked = locked(role);
    if (isLocked) return isLocked;
    const payload = await request.json();
    const problem = roleDetails(payload, { partial: true, existing: role });
    if (problem) return problem;
    Object.assign(role, {
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(payload.description !== undefined
        ? { description: String(payload.description).trim() }
        : {}),
      ...(payload.permissions !== undefined
        ? { permissions: normalizePlatformPermissions(payload.permissions) }
        : {}),
      updatedAt: now(),
    });
    return ok(toRoleView(role), { message: 'Platform role updated' });
  }),

  ...['activate', 'deactivate'].map((action) =>
    http.post(apiUrl(`${ROLES}/:id/${action}`), async ({ request, params }) => {
      const error = await denied(request);
      if (error) return error;
      const role = findRole(params.id);
      if (!role) return missing();
      const isLocked = locked(role);
      if (isLocked) return isLocked;
      const status = action === 'activate' ? 'active' : 'inactive';
      if (role.status === status)
        return apiError(409, 'invalid_state', `The role is already ${status}`);
      Object.assign(role, { status, updatedAt: now() });
      return ok(toRoleView(role), { message: `Platform role ${action}d` });
    }),
  ),

  http.delete(apiUrl(`${ROLES}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const role = findRole(params.id);
    if (!role) return missing();
    const isLocked = locked(role);
    if (isLocked) return isLocked;
    const holders = staffWithRole(role.id).length;
    if (holders > 0) {
      return apiError(
        409,
        'role_in_use',
        `${holders} staff ${holders === 1 ? 'member has' : 'members have'} this role. Give them another role first.`,
      );
    }
    db.platformRoles.splice(db.platformRoles.indexOf(role), 1);
    return ok(null, { message: 'Platform role deleted' });
  }),
];

/* ------------------------------------------------------------------ staff */

const findStaff = (id) => db.platformStaff.find((member) => member.id === id);

/** Stored member -> PlatformStaffView. */
const toStaffView = (member) => {
  const role = findRole(member.roleId);
  const extraPermissions = extraPlatformPermissions(member.extraPermissions, role?.permissions);
  return {
    membershipId: member.id,
    userId: `U-${member.id}`,
    fullName: member.name,
    email: member.email,
    ...phonesView({ phone: member.phone || undefined, phoneCountryId: member.phoneCountryId }),
    ...(member.title ? { title: member.title } : {}),
    imageId: member.imageId ?? null,
    role: { id: role?.id ?? '', name: role?.name ?? 'No role', status: role?.status ?? 'inactive' },
    extraPermissions,
    permissions: combinePlatformPermissions(role?.permissions, extraPermissions),
    status: member.status === 'active' ? 'active' : 'suspended',
    isOwner: member.id === OWNER_STAFF_ID,
    mustChangePassword: !member.lastActiveAt,
    mfaEnrolled: Boolean(member.lastActiveAt),
    ...(member.lastActiveAt ? { lastActiveAt: member.lastActiveAt } : {}),
    createdAt: member.createdAt,
    updatedAt: member.updatedAt,
  };
};

const otherActiveSuperAdmins = (exceptId) =>
  db.platformStaff.filter(
    (member) =>
      member.id !== exceptId && member.roleId === SYSTEM_ROLE_ID && member.status === 'active',
  ).length;

const staffDetails = (payload, { partial = false } = {}) => {
  const details = [];
  const has = (key) => !partial || payload[key] !== undefined;
  if (has('fullName') && blank(payload.fullName)) details.push('fullName should not be empty');
  if (has('email') && !EMAIL.test(payload.email ?? '')) details.push('email must be an email');
  if (payload.title && String(payload.title).length > 60)
    details.push('title must be at most 60 characters');
  if (has('platformRoleId') && blank(payload.platformRoleId))
    details.push('platformRoleId should not be empty');
  if (
    payload.extraPermissions !== undefined &&
    (!Array.isArray(payload.extraPermissions) ||
      payload.extraPermissions.some((key) => !ALL_PLATFORM_PERMISSIONS.includes(key)))
  )
    details.push('extraPermissions must be platform permissions');
  if (payload.imageId !== undefined && payload.imageId !== null && blank(payload.imageId))
    details.push('imageId must be a file id');
  if (!partial && String(payload.temporaryPassword ?? '').length < 12)
    details.push('temporaryPassword must be at least 12 characters');
  return details.length ? badRequest(details) : null;
};

const staffHandlers = [
  http.get(apiUrl(`${STAFF}/stats`), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const active = db.platformStaff.filter((member) => member.status === 'active').length;
    return ok({
      total: db.platformStaff.length,
      active,
      suspended: db.platformStaff.length - active,
      roles: db.platformRoles.length,
      activeRoles: db.platformRoles.filter((role) => role.status === 'active').length,
    });
  }),

  http.get(apiUrl(STAFF), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const rows = db.platformStaff.map((member) => {
      const view = toStaffView(member);
      return { ...view, roleId: view.role.id, roleName: view.role.name };
    });
    const { data, meta } = queryCollection(rows, new URL(request.url).searchParams, {
      searchFields: ['fullName', 'email', 'title', 'roleName'],
      filterFields: ['roleId', 'status'],
      defaultSort: { field: 'fullName', order: 'asc' },
    });
    return ok(
      data.map(({ roleId: _roleId, roleName: _roleName, ...view }) => view),
      { meta, message: 'Platform staff' },
    );
  }),

  http.get(apiUrl(`${STAFF}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const member = findStaff(params.id);
    return member ? ok(toStaffView(member)) : missing();
  }),

  http.post(apiUrl(STAFF), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const payload = await request.json();
    const problem = staffDetails(payload);
    if (problem) return problem;
    const badPhone = phoneError(payload);
    if (badPhone) return badPhone;
    const role = findRole(payload.platformRoleId);
    if (!role || role.status !== 'active')
      return badRequest(['platformRoleId must be an active platform role']);
    const email = payload.email.trim().toLowerCase();
    if (db.platformStaff.some((member) => member.email === email))
      return apiError(409, 'email_in_use', 'This email already has an account');
    const time = now();
    const member = {
      id: nextId(db.platformStaff, 'PS-', 1000),
      name: payload.fullName.trim(),
      email,
      ...storePhones({ phone: payload.phone, phoneCountryId: payload.phoneCountryId }),
      title: payload.title?.trim() ?? '',
      imageId: payload.imageId ?? null,
      roleId: role.id,
      extraPermissions: extraPlatformPermissions(payload.extraPermissions ?? [], role.permissions),
      status: payload.status === 'suspended' ? 'inactive' : 'active',
      createdAt: time,
      updatedAt: time,
      lastActiveAt: null,
    };
    db.platformStaff.unshift(member);
    return ok(toStaffView(member), { status: 201, message: 'Platform staff member added' });
  }),

  http.patch(apiUrl(`${STAFF}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const member = findStaff(params.id);
    if (!member) return missing();
    const payload = await request.json();
    const problem = staffDetails(payload, { partial: true });
    if (problem) return problem;
    const badPhone = phoneError(payload);
    if (badPhone) return badPhone;
    const roleId = payload.platformRoleId ?? member.roleId;
    const role = findRole(roleId);
    if (payload.platformRoleId !== undefined && payload.platformRoleId !== member.roleId) {
      if (!role || role.status !== 'active')
        return badRequest(['platformRoleId must be an active platform role']);
      if (member.id === OWNER_STAFF_ID)
        return apiError(403, 'owner_protected', "The platform owner's role can't be changed");
      if (
        member.roleId === SYSTEM_ROLE_ID &&
        member.status === 'active' &&
        otherActiveSuperAdmins(member.id) === 0
      )
        return apiError(409, 'last_super_admin', 'Keep at least one active super admin');
    }
    if (payload.email !== undefined) {
      const email = payload.email.trim().toLowerCase();
      if (db.platformStaff.some((item) => item.id !== member.id && item.email === email))
        return apiError(409, 'email_in_use', 'This email already has an account');
      member.email = email;
    }
    Object.assign(member, {
      ...(payload.fullName !== undefined ? { name: payload.fullName.trim() } : {}),
      ...(payload.phone !== undefined
        ? {
            phone: '',
            phoneCountryId: undefined,
            ...storePhones({ phone: payload.phone, phoneCountryId: payload.phoneCountryId }),
          }
        : {}),
      ...(payload.title !== undefined ? { title: payload.title ?? '' } : {}),
      ...(payload.imageId !== undefined ? { imageId: payload.imageId } : {}),
      roleId,
      ...(payload.extraPermissions !== undefined
        ? {
            extraPermissions: extraPlatformPermissions(payload.extraPermissions, role?.permissions),
          }
        : {}),
      updatedAt: now(),
    });
    return ok(toStaffView(member), { message: 'Platform staff member updated' });
  }),

  http.post(apiUrl(`${STAFF}/:id/suspend`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const member = findStaff(params.id);
    if (!member) return missing();
    if (member.id === OWNER_STAFF_ID)
      return apiError(403, 'owner_protected', "The platform owner can't be suspended");
    if (member.roleId === SYSTEM_ROLE_ID && otherActiveSuperAdmins(member.id) === 0)
      return apiError(409, 'last_super_admin', 'Keep at least one active super admin');
    if (member.status !== 'active')
      return apiError(409, 'invalid_state', 'This staff member is already suspended');
    Object.assign(member, { status: 'inactive', updatedAt: now() });
    return ok(toStaffView(member), { message: 'Platform staff member suspended' });
  }),

  http.post(apiUrl(`${STAFF}/:id/reactivate`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const member = findStaff(params.id);
    if (!member) return missing();
    if (member.status === 'active')
      return apiError(409, 'invalid_state', 'This staff member is already active');
    Object.assign(member, { status: 'active', updatedAt: now() });
    return ok(toStaffView(member), { message: 'Platform staff member reactivated' });
  }),

  http.delete(apiUrl(`${STAFF}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const member = findStaff(params.id);
    if (!member) return missing();
    if (member.id === OWNER_STAFF_ID)
      return apiError(403, 'owner_protected', "The platform owner can't be removed");
    if (
      member.roleId === SYSTEM_ROLE_ID &&
      member.status === 'active' &&
      otherActiveSuperAdmins(member.id) === 0
    )
      return apiError(409, 'last_super_admin', 'Keep at least one active super admin');
    db.platformStaff.splice(db.platformStaff.indexOf(member), 1);
    return ok(null, { message: 'Platform staff member removed' });
  }),
];

/* -------------------------------------------------------------- dashboard */

const DAY = 24 * 60 * 60 * 1000;
const MONTHS = 9;
const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const invited = (org) => org.status === 'active' && !org.ownerActivated;

const buildDashboard = () => {
  const today = new Date();
  const orgs = db.tenants;
  const members = db.tenantMembers ?? [];
  const live = orgs.filter((org) => org.status !== 'suspended');
  const groups = [
    ...new Map(
      ORG_PERMISSION_CATALOGUE.filter((item) => !item.alwaysEnabled).map((item) => [
        item.groupKey,
        item.group,
      ]),
    ),
  ];

  return {
    generatedAt: today.toISOString(),
    summary: {
      organizations: orgs.length,
      newThisMonth: orgs.filter((org) => today - new Date(org.createdAt) <= 30 * DAY).length,
      active: orgs.filter((org) => org.status === 'active' && org.ownerActivated).length,
      invited: orgs.filter(invited).length,
      suspended: orgs.filter((org) => org.status === 'suspended').length,
      clinicsUsed: orgs.reduce((sum, org) => sum + org.activeClinics, 0),
      clinicCapacity: orgs.reduce((sum, org) => sum + org.clinicLimit, 0),
      members: members.length,
      activeMembers: members.filter((member) => member.status === 'active').length,
    },
    growth: Array.from({ length: MONTHS }, (_, index) => {
      const start = new Date(today.getFullYear(), today.getMonth() - (MONTHS - 1 - index), 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      const created = orgs.filter((org) => new Date(org.createdAt) < end);
      return {
        month: monthKey(start),
        label: start.toLocaleString('en-US', { month: 'short' }),
        organizations: created.length,
        added: created.filter((org) => new Date(org.createdAt) >= start).length,
      };
    }),
    status: [
      {
        status: 'active',
        value: orgs.filter((org) => org.status === 'active' && org.ownerActivated).length,
      },
      { status: 'invited', value: orgs.filter(invited).length },
      { status: 'suspended', value: orgs.filter((org) => org.status === 'suspended').length },
    ],
    permissionAdoption: groups
      .map(([group, label]) => {
        const keys = ORG_PERMISSION_CATALOGUE.filter((item) => item.groupKey === group).map(
          (item) => item.key,
        );
        const enabled = live.filter((org) =>
          keys.some((key) => org.enabledPermissions.includes(key)),
        ).length;
        return {
          group,
          label,
          enabled,
          percent: live.length ? Math.round((enabled / live.length) * 100) : 0,
        };
      })
      .sort((a, b) => b.percent - a.percent),
    clinicUsage: orgs
      .map((org) => ({
        id: org.id,
        name: org.name,
        used: org.activeClinics,
        limit: org.clinicLimit,
      }))
      .sort((a, b) => b.used / b.limit - a.used / a.limit || b.used - a.used)
      .slice(0, 6),
    attention: orgs
      .map((org) => {
        const age = Math.floor((today - new Date(org.createdAt)) / DAY);
        let issue = null;
        if (org.status === 'suspended')
          issue = { reason: 'Suspended - members cannot sign in', tone: 'danger' };
        else if (invited(org) && age >= 3)
          issue = { reason: `Invite not accepted after ${age} days`, tone: 'warning' };
        else if (org.activeClinics >= org.clinicLimit && org.clinicLimit > 1)
          issue = {
            reason: `At clinic limit (${org.activeClinics} of ${org.clinicLimit})`,
            tone: 'info',
          };
        return issue && { id: org.id, name: org.name, ...issue };
      })
      .filter(Boolean),
    recent: [...orgs]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map((org) => ({
        id: org.id,
        name: org.name,
        code: org.code,
        status: org.status,
        ownerActivated: org.ownerActivated,
        ownerName: org.owner.fullName,
        createdAt: org.createdAt,
      })),
  };
};

const dashboardHandlers = [
  http.get(apiUrl('/platform/dashboard'), async ({ request }) => {
    const error = await denied(request);
    return error ?? ok(buildDashboard(), { message: 'Tenant dashboard' });
  }),
];

export const platformHandlers = [...dashboardHandlers, ...roleHandlers, ...staffHandlers];
