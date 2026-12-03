import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { organizationStatus } from '@/features/tenants/tenantHelpers';
import { fileService } from '@/services/fileService';
import { readPhone } from '@/utils/phone';
import { STATUS } from './platformConstants';

const roles = ENDPOINTS.PLATFORM_ROLES;
const staff = ENDPOINTS.PLATFORM_STAFF;

/**
 * Platform console API: roles, staff and the tenant dashboard.
 *
 * The screens keep their own field names; the adapters below translate API rows
 * (`membershipId`, `fullName`, staff status `suspended`) into them, and list params back
 * (`sortBy=name` -> `fullName`, status `inactive` -> `suspended`). Staff "inactive" in the
 * UI is `suspended` in the API.
 */

/* ---------------------------------------------------------------- adapters */

/** API staff row -> the staff screens' shape (keeps every API field too). */
export const toStaffMember = (row) =>
  row && {
    ...row,
    id: row.membershipId,
    name: row.fullName,
    roleId: row.role?.id ?? '',
    roleName: row.role?.name ?? 'No role',
    roleStatus: row.role?.status ?? null,
    status: row.status === 'suspended' ? STATUS.INACTIVE : STATUS.ACTIVE,
    owner: Boolean(row.isOwner),
    extraPermissions: row.extraPermissions ?? [],
    permissions: row.permissions ?? [],
    imageId: row.imageId ?? null,
    imageUrl: fileService.publicUrl(row.imageId),
    // phone = digits (for the edit form); phoneDisplay = "+91 98765 43210"
    ...(() => {
      const phone = readPhone(row);
      return {
        phone: phone.number,
        phoneCountryId: phone.countryId,
        phoneCountryCode: phone.countryCode,
        phoneDisplay: phone.display,
      };
    })(),
  };

const STAFF_SORT = { name: 'fullName' };
const staffParams = ({ status, ...params } = {}) => ({
  ...params,
  ...(params.sortBy ? { sortBy: STAFF_SORT[params.sortBy] ?? params.sortBy } : {}),
  ...(status ? { status: status === STATUS.INACTIVE ? 'suspended' : 'active' } : {}),
});

const mapList = (mapRow) => (response) => ({
  ...response,
  data: (response?.data ?? []).map(mapRow),
});
const mapOne = (mapRow) => (response) => ({ ...response, data: mapRow(response?.data) });

/** API dashboard -> the dashboard cards' shape (tenant wording, `organizationName`). */
export const toTenantDashboard = (data) =>
  data && {
    generatedAt: data.generatedAt,
    summary: {
      tenants: data.summary.organizations,
      newThisMonth: data.summary.newThisMonth,
      active: data.summary.active,
      invited: data.summary.invited,
      suspended: data.summary.suspended,
      clinicsUsed: data.summary.clinicsUsed,
      clinicCapacity: data.summary.clinicCapacity,
      users: data.summary.members,
      activeUsers: data.summary.activeMembers,
    },
    growth: (data.growth ?? []).map(({ month, label, organizations, added }) => ({
      month,
      label,
      tenants: organizations,
      added,
    })),
    status: data.status ?? [],
    moduleAdoption: (data.permissionAdoption ?? []).map(({ group, label, enabled, percent }) => ({
      key: group,
      label,
      enabled,
      percent,
    })),
    clinicUsage: (data.clinicUsage ?? []).map(({ name, ...rest }) => ({
      ...rest,
      organizationName: name,
    })),
    attention: (data.attention ?? []).map(({ name, ...rest }) => ({
      ...rest,
      organizationName: name,
    })),
    recent: (data.recent ?? []).map((item) => ({
      id: item.id,
      organizationName: item.name,
      workspace: item.code,
      status: organizationStatus(item),
      adminName: item.ownerName ?? '',
      createdAt: item.createdAt,
    })),
  };

/* ----------------------------------------------------------------- service */

export const platformService = {
  /** Tenant dashboard: summary, growth, status, adoption, clinic usage, attention, recent. */
  getDashboard: () => apiClient.get(ENDPOINTS.PLATFORM_DASHBOARD).then(mapOne(toTenantDashboard)),

  /** `?search=&status=&sortBy=name|createdAt|staffCount&sortOrder=&page=&limit=` */
  listRoles: (params) => apiClient.get(roles, { params }),
  getRole: (id) => apiClient.get(`${roles}/${id}`),
  /** `{ name, description, permissions }` - the API normalises (implied view). */
  createRole: (payload) => apiClient.post(roles, payload),
  /** Any of `{ name, description, permissions }`. */
  updateRole: (id, payload) => apiClient.patch(`${roles}/${id}`, payload),
  updateRoleStatus: (id, status) =>
    apiClient.post(`${roles}/${id}/${status === STATUS.ACTIVE ? 'activate' : 'deactivate'}`),
  /** 409 `role_in_use` while staff hold the role; 403 `role_locked` for Super Admin. */
  removeRole: (id) => apiClient.delete(`${roles}/${id}`),

  /** `?search=&roleId=&status=active|inactive&sortBy=&sortOrder=&page=&limit=` */
  listStaff: (params) =>
    apiClient.get(staff, { params: staffParams(params) }).then(mapList(toStaffMember)),
  /** `{ total, active, inactive, roles, activeRoles }` */
  getStaffStats: () =>
    apiClient
      .get(`${staff}/stats`)
      .then(mapOne((stats) => stats && { ...stats, inactive: stats.suspended })),
  /** `{ fullName, email, phone?, title?, platformRoleId, extraPermissions, status, temporaryPassword }` */
  createStaff: (payload) => apiClient.post(staff, payload).then(mapOne(toStaffMember)),
  /** Only the changed fields: `{ fullName?, email?, phone?, title?, platformRoleId?, extraPermissions? }` */
  updateStaff: (id, payload) =>
    apiClient.patch(`${staff}/${id}`, payload).then(mapOne(toStaffMember)),
  updateStaffStatus: (id, status) =>
    apiClient
      .post(`${staff}/${id}/${status === STATUS.ACTIVE ? 'reactivate' : 'suspend'}`)
      .then(mapOne(toStaffMember)),
  /** Disables the account (the email can't be reused). */
  removeStaff: (id) => apiClient.delete(`${staff}/${id}`),
};
