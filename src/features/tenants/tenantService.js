import apiClient from '@/services/apiClient';
import { ENDPOINTS } from '@/config/api.config';
import { fileService } from '@/services/fileService';
import { readPhone } from '@/utils/phone';
import { DEFAULT_CLINIC_LIMIT, TENANT_STATUS } from './tenantConstants';
import { organizationStatus } from './tenantHelpers';

const base = ENDPOINTS.PLATFORM_ORGANIZATIONS;

/**
 * Platform tenants = the API's organizations (`/platform/organizations`).
 *
 * The screens keep their tenant wording; the adapters below translate API rows
 * (`name`, `code`, `owner`, `activeClinics`, `memberCount`) into it, and list params back
 * (`sortBy=organizationName` -> `name`, status `invited` -> `status=active&invited=true`).
 */

/* ---------------------------------------------------------------- adapters */

/** API organization -> tenant (keeps every API field too). */
export const toTenant = (org) =>
  org && {
    ...org,
    organizationName: org.name,
    workspace: org.code,
    apiStatus: org.status,
    status: organizationStatus(org),
    adminName: org.owner?.fullName ?? '',
    adminEmail: org.owner?.email ?? '',
    adminLastSignInAt: org.owner?.lastSignInAt ?? null,
    primaryClinicName: org.primaryClinic?.name ?? '',
    primaryClinicCity: org.primaryClinic?.city ?? '',
    clinicCount: org.activeClinics ?? 0,
    clinicLimit: org.clinicLimit ?? DEFAULT_CLINIC_LIMIT,
    userCount: org.memberCount ?? 0,
    activeUserCount: org.activeMemberCount ?? null,
    enabledPermissions: org.enabledPermissions ?? [],
    lastActiveAt: org.lastActiveAt ?? null,
  };

/** API clinic -> clinic card fields. */
export const toClinic = (clinic) => {
  if (!clinic) return clinic;
  const phone = readPhone(clinic.profile);
  return {
    ...clinic,
    address: [clinic.profile?.address?.line1, clinic.profile?.address?.line2]
      .filter(Boolean)
      .join(', '),
    city: clinic.profile?.address?.city ?? '',
    state: clinic.profile?.address?.state ?? '',
    postalCode: clinic.profile?.address?.postalCode ?? '',
    // location ids (absent when not set)
    countryId: clinic.profile?.address?.countryId ?? null,
    stateId: clinic.profile?.address?.stateId ?? null,
    cityId: clinic.profile?.address?.cityId ?? null,
    // "+91 98765 43210" for display; the parts for the edit form
    phone: phone.display,
    phoneNumber: phone.number,
    phoneCountryId: phone.countryId,
    phoneCountryCode: phone.countryCode,
    userCount: clinic.memberCount ?? 0,
  };
};

/** API member -> tenant user row. */
export const toTenantUser = (member) =>
  member && {
    ...member,
    id: member.membershipId,
    name: member.fullName,
    roleNames: (member.roles ?? []).map((role) => role.name),
    role: member.isOrgAdmin && !member.roles?.length ? 'Organization admin' : '',
    imageUrl: fileService.publicUrl(member.imageId),
    lastActiveAt: member.lastActiveAt ?? null,
  };

const mapList = (mapRow) => (response) => ({
  ...response,
  data: (response?.data ?? []).map(mapRow),
});
const mapOne = (mapRow) => (response) => ({ ...response, data: mapRow(response?.data) });

const TENANT_SORT = {
  organizationName: 'name',
  workspace: 'code',
  clinicCount: 'activeClinics',
  userCount: 'memberCount',
};
const STATUS_FILTER = {
  [TENANT_STATUS.ACTIVE]: { status: 'active', invited: 'false' },
  [TENANT_STATUS.INVITED]: { status: 'active', invited: 'true' },
  [TENANT_STATUS.SUSPENDED]: { status: 'suspended' },
};
const tenantParams = ({ status, ...params } = {}) => ({
  ...params,
  ...(params.sortBy ? { sortBy: TENANT_SORT[params.sortBy] ?? params.sortBy } : {}),
  ...(status ? STATUS_FILTER[status] : {}),
});

const USER_SORT = { name: 'fullName' };
const userParams = (params = {}) => ({
  ...params,
  ...(params.sortBy ? { sortBy: USER_SORT[params.sortBy] ?? params.sortBy } : {}),
});

/* ----------------------------------------------------------------- service */

export const tenantService = {
  /** `?search=&status=active|invited|suspended&sortBy=&sortOrder=&page=&limit=` */
  list: (params) => apiClient.get(base, { params: tenantParams(params) }).then(mapList(toTenant)),
  /** `{ total, active, invited, suspended, clinics }` */
  getStats: () => apiClient.get(`${base}/stats`),
  /** `{ code, available, reason? }` - the code is the workspace (`/<code>`). */
  checkWorkspace: (code, config) =>
    apiClient.get(`${base}/code-availability`, { params: { code }, ...config }),
  getById: (id) => apiClient.get(`${base}/${id}`).then(mapOne(toTenant)),
  /** `{ name }` - the code never changes. */
  rename: (id, name) => apiClient.patch(`${base}/${id}`, { name }).then(mapOne(toTenant)),
  /** The organization's staff (read-only): `?search=&status=&clinicId=&sortBy=&page=&limit=` */
  listUsers: (id, params) =>
    apiClient
      .get(`${base}/${id}/members`, { params: userParams(params) })
      .then(mapList(toTenantUser)),
  /** Clinics, oldest (primary) first. */
  listClinics: (id) => apiClient.get(`${base}/${id}/clinics`).then(mapList(toClinic)),
  /** 409 `clinic_limit_reached` at the limit; 409 `clinic_exists` when the code is taken. */
  addClinic: (id, clinic) => apiClient.post(`${base}/${id}/clinics`, clinic).then(mapOne(toClinic)),
  /** `{ clinicLimit }` - from the active clinics up to 50. Returns the organization. */
  updateClinicLimit: (id, clinicLimit) =>
    apiClient.put(`${base}/${id}/clinic-limit`, { clinicLimit }).then(mapOne(toTenant)),
  /** Every organization permission: `[{ key, label, group, groupKey, alwaysEnabled }]`. */
  getPermissionCatalogue: () => apiClient.get(ENDPOINTS.PLATFORM_PERMISSIONS),
  /** Replaces the enabled feature permissions (Administration is always on). */
  updatePermissions: (id, permissions) =>
    apiClient.put(`${base}/${id}/permissions`, { permissions }),
  /** The roles every new organization gets: `[{ code, name, description, locked, permissions }]`. */
  getRoleTemplates: () => apiClient.get(ENDPOINTS.PLATFORM_ROLE_TEMPLATES),
  /**
   * Creates the organization, its owner (temporary password), first clinic and default
   * roles. Returns `{ organizationId, organization, roles, ... }`.
   */
  create: (payload) =>
    apiClient.post(base, payload).then((response) => ({
      ...response,
      data: response?.data && {
        ...response.data,
        tenant: toTenant(response.data.organization),
      },
    })),
  updateStatus: (id, status) =>
    apiClient
      .post(`${base}/${id}/${status === TENANT_STATUS.SUSPENDED ? 'suspend' : 'reactivate'}`)
      .then(mapOne(toTenant)),
};
