import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { toClinic } from '@/features/tenants/tenantService';
import { fileService } from '@/services/fileService';
import { STATUS } from './organizationConstants';

const roles = ENDPOINTS.ORG_ROLES;
const members = ENDPOINTS.ORG_MEMBERS;
const clinics = ENDPOINTS.ORG_CLINICS;

/**
 * The signed-in organization's own administration API: permissions, roles, clinics, members.
 * Contract: docs/backend/platform-and-organization-access.md (Part C).
 *
 * The screens say "users"; the API says "members". User status `suspended` is shown as
 * Inactive, and is changed with suspend / reactivate.
 */

/* ---------------------------------------------------------------- adapters */

/** API role -> role card / form (`effectivePermissions` = what holders really get). */
export const toRole = (role) =>
  role && {
    ...role,
    description: role.description ?? '',
    permissions: role.permissions ?? [],
    effectivePermissions: role.effectivePermissions ?? role.permissions ?? [],
    memberCount: role.memberCount ?? 0,
    isDefault: Boolean(role.isDefault),
    locked: Boolean(role.locked),
  };

/** API clinic -> clinic card, with its logo (`imageId` = a file of the shared file API). */
export const toOrgClinic = (clinic) =>
  clinic && {
    ...toClinic(clinic),
    imageId: clinic.imageId ?? null,
    imageUrl: fileService.publicUrl(clinic.imageId) ?? clinic.profile?.logoUrl ?? null,
  };

/** API member -> user row (keeps every API field too). */
export const toUser = (member) =>
  member && {
    ...member,
    id: member.membershipId,
    name: member.fullName,
    roles: member.roles ?? [],
    roleId: member.roles?.[0]?.id ?? '',
    extraPermissions: member.extraPermissions ?? [],
    allClinics: member.branchAccess?.mode === 'all',
    clinicIds: member.branchAccess?.mode === 'all' ? [] : (member.branchAccess?.clinicIds ?? []),
    credentialType: member.credentialType ?? 'none',
    status: member.status === 'suspended' ? STATUS.INACTIVE : STATUS.ACTIVE,
    owner: (member.roles ?? []).some((role) => role.code === 'owner'),
    lastActiveAt: member.lastActiveAt ?? null,
    imageId: member.imageId ?? null,
    imageUrl: fileService.publicUrl(member.imageId),
  };

const mapList = (mapRow) => (response) => ({
  ...response,
  data: (response?.data ?? []).map(mapRow),
});
const mapOne = (mapRow) => (response) => ({ ...response, data: mapRow(response?.data) });

const USER_SORT = { name: 'fullName' };
const userParams = ({ status, ...params } = {}) => ({
  ...params,
  ...(params.sortBy ? { sortBy: USER_SORT[params.sortBy] ?? params.sortBy } : {}),
  ...(status ? { status: status === STATUS.INACTIVE ? 'suspended' : 'active' } : {}),
});

/* ----------------------------------------------------------------- service */

export const organizationService = {
  /** Permissions enabled for the organization: `[{ key, label, group, groupKey }]`. */
  getPermissions: () => apiClient.get(ENDPOINTS.ORG_PERMISSIONS),

  /** Default roles (Owner, Clinic Manager, Doctor) and the organization's own. */
  listRoles: (params) => apiClient.get(roles, { params }).then(mapList(toRole)),
  getRole: (id) => apiClient.get(`${roles}/${id}`).then(mapOne(toRole)),
  /** `{ name, description, permissions }` - only permissions enabled for the organization. */
  createRole: (payload) => apiClient.post(roles, payload).then(mapOne(toRole)),
  /** Any of `{ name, description, permissions }`. 403 `role_locked` for Owner. */
  updateRole: (id, payload) => apiClient.patch(`${roles}/${id}`, payload).then(mapOne(toRole)),
  /** 409 `default_role` for the default roles; 409 `role_in_use` while users hold it. */
  removeRole: (id) => apiClient.delete(`${roles}/${id}`),

  /** Every clinic of the organization, primary first. */
  listClinics: () => apiClient.get(clinics).then(mapList(toOrgClinic)),
  /** `{ code, name, timezone, profile, imageId? }`. 409 `clinic_limit_reached` at the limit. */
  createClinic: (payload) => apiClient.post(clinics, payload).then(mapOne(toOrgClinic)),
  /** Any of `{ name, timezone, profile, status, imageId }` - the code never changes. */
  updateClinic: (id, payload) =>
    apiClient.patch(`${clinics}/${id}`, payload).then(mapOne(toOrgClinic)),
  /** Active / inactive is a field of the clinic: `PATCH /clinics/{id}` with `{ status }`. */
  updateClinicStatus: (id, status) =>
    apiClient.patch(`${clinics}/${id}`, { status }).then(mapOne(toOrgClinic)),

  /** `?search=&status=&roleId=&clinicId=&sortBy=&sortOrder=&page=&limit=` */
  listUsers: (params) =>
    apiClient.get(members, { params: userParams(params) }).then(mapList(toUser)),
  /**
   * `{ fullName, email, temporaryPassword, roleIds, extraPermissions, branchAccess,
   * credentialType, imageId? }` - the person sets their own password at first sign-in.
   */
  createUser: (payload) => apiClient.post(members, payload).then(mapOne(toUser)),
  /** Any of `{ fullName, roleIds, extraPermissions, branchAccess, imageId }`. You can't change your own access. */
  updateUserAccess: (id, payload) =>
    apiClient.patch(`${members}/${id}/access`, payload).then(mapOne(toUser)),
  updateUserStatus: (id, status) =>
    apiClient
      .post(`${members}/${id}/${status === STATUS.ACTIVE ? 'reactivate' : 'suspend'}`)
      .then(mapOne(toUser)),
};
