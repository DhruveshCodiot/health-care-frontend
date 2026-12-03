import { isReservedWorkspace, PLATFORM_WORKSPACE } from '@/routes/workspace';
import { locationService } from '@/services/locationService';
import { toPhonePayload } from '@/utils/phone';
import {
  API_REQUIRES_CLINIC_TIMEZONE,
  DEFAULT_CLINIC_COUNTRY,
  DEFAULT_CLINIC_LIMIT,
  defaultTimezone,
  TENANT_STATUS,
  WORKSPACE_MAX,
  WORKSPACE_MIN,
  WORKSPACE_PATTERN,
} from './tenantConstants';

/**
 * Tenant status as the platform shows it: the API's `active | suspended`, plus "invited"
 * while the owner hasn't finished their first sign-in (`ownerActivated: false`).
 */
export const organizationStatus = ({ status, ownerActivated } = {}) => {
  if (status === TENANT_STATUS.SUSPENDED) return TENANT_STATUS.SUSPENDED;
  return ownerActivated === false ? TENANT_STATUS.INVITED : TENANT_STATUS.ACTIVE;
};

/** "Riverbend Physical Therapy & Co." -> "riverbend-physical-therapy-co" (fits the rules). */
export const toWorkspaceSlug = (value = '') =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, WORKSPACE_MAX)
    .replace(/-+$/g, '');

/**
 * Why a workspace name can't be used, or null when the format is fine (uniqueness is checked
 * by the API). Reserved names would shadow app pages (`/patients`) or the platform itself.
 */
export const workspaceFormatError = (workspace = '') => {
  if (!workspace) return 'Workspace name is required';
  if (workspace.length < WORKSPACE_MIN) return `Use at least ${WORKSPACE_MIN} characters`;
  if (workspace.length > WORKSPACE_MAX) return `Use at most ${WORKSPACE_MAX} characters`;
  if (!WORKSPACE_PATTERN.test(workspace))
    return 'Use lowercase letters, numbers and single hyphens; start and end with a letter or number';
  if (workspace === PLATFORM_WORKSPACE || isReservedWorkspace(workspace))
    return 'This name is reserved. Choose another workspace name';
  return null;
};

export const tenantInitialValues = () => ({
  organizationName: '',
  workspace: '',
  clinicLimit: DEFAULT_CLINIC_LIMIT,
  adminName: '',
  adminEmail: '',
  adminPassword: '',
  confirmPassword: '',
  clinicName: '',
  clinicPhone: '',
  clinicPhoneCountryId: DEFAULT_CLINIC_COUNTRY.id,
  clinicAddress: '',
  clinicCountryId: DEFAULT_CLINIC_COUNTRY.id,
  clinicCity: '',
  clinicCityId: '',
  clinicState: '',
  clinicPostalCode: '',
  clinicTimezone: defaultTimezone(),
});

const trim = (value) => (typeof value === 'string' ? value.trim() : value);

/** Clinic code (unique within the organization), derived from its name: "Downtown" -> "downtown". */
export const toClinicCode = (name = '') => {
  const slug = toWorkspaceSlug(name);
  return slug.length >= 2 ? slug : `clinic-${slug || 'main'}`;
};

/** Form values -> create-organization request (POST /platform/organizations). */
export const toTenantPayload = (values) => ({
  organization: {
    code: trim(values.workspace).toLowerCase(),
    name: trim(values.organizationName),
    clinicLimit: Number(values.clinicLimit),
  },
  clinic: toClinicPayload(values),
  admin: {
    email: trim(values.adminEmail).toLowerCase(),
    fullName: trim(values.adminName),
    temporaryPassword: values.adminPassword,
  },
});

/**
 * Clinic form fields -> clinic request body (first clinic, "add clinic", edit). The phone goes
 * as `phoneCountryId` + the number without its country code; `forUpdate` sends `phone: null`
 * for an emptied phone so an edit can remove it.
 */
export const toClinicPayload = (values, { forUpdate = false } = {}) => {
  const phone = toPhonePayload(values.clinicPhoneCountryId, values.clinicPhone, {
    clear: forUpdate,
  });
  return {
    code: toClinicCode(values.clinicName),
    name: trim(values.clinicName),
    // not shown or kept by the app; sent only while the API requires it (see the constant)
    ...(API_REQUIRES_CLINIC_TIMEZONE
      ? { timezone: values.clinicTimezone || defaultTimezone() }
      : {}),
    profile: {
      address: {
        line1: trim(values.clinicAddress),
        city: trim(values.clinicCity),
        state: values.clinicState,
        postalCode: trim(values.clinicPostalCode),
      },
      ...phone,
    },
  };
};

/**
 * Adds the address's location ids (`countryId`, `stateId`, `cityId`) to a clinic request body.
 * The country is the one chosen (`clinicCountryId`); the state id is looked up by the state
 * code; the city id only when the city was picked from the list (`clinicCityId`). The API replaces the address as a whole on PATCH, so
 * every save sends them again.
 */
export const withClinicLocation = async (clinicPayload, values) => {
  const address = clinicPayload?.profile?.address;
  if (!address) return clinicPayload;
  const ids = await locationService.resolveAddressIds({
    countryId: values.clinicCountryId,
    stateCode: address.state,
    cityId: values.clinicCityId,
  });
  return {
    ...clinicPayload,
    profile: { ...clinicPayload.profile, address: { ...address, ...ids } },
  };
};

/** Empty clinic fields, defaulting state / time zone from an existing clinic. */
export const clinicInitialValues = (template) => ({
  clinicName: '',
  clinicPhone: '',
  // a new clinic's phone starts in its country
  clinicPhoneCountryId: template?.countryId ?? DEFAULT_CLINIC_COUNTRY.id,
  clinicAddress: '',
  clinicCountryId: template?.countryId ?? DEFAULT_CLINIC_COUNTRY.id,
  clinicCity: template?.city ?? '',
  clinicCityId: template?.cityId ?? '',
  clinicState: template?.state ?? '',
  clinicPostalCode: '',
  clinicTimezone: template?.timezone ?? defaultTimezone(),
});

/** API paths for clinic requests (body is the clinic itself) -> form fields. */
export const CLINIC_FIELD_MAP = {
  code: 'clinicName',
  name: 'clinicName',
  'profile.phone': 'clinicPhone',
  'profile.phoneCountryId': 'clinicPhoneCountryId',
  'profile.address': 'clinicAddress',
  'profile.address.line1': 'clinicAddress',
  'profile.address.city': 'clinicCity',
  'profile.address.state': 'clinicState',
  'profile.address.postalCode': 'clinicPostalCode',
  'profile.address.countryId': 'clinicCountryId',
  'profile.address.stateId': 'clinicState',
  'profile.address.cityId': 'clinicCity',
};

/**
 * Clinic errors the API reports by code (no field path in `details`): put them on the field.
 * `invalid_phone` = the number doesn't fit its country.
 */
export const applyClinicCodeErrors = (appError, helpers) => {
  if (appError?.code === 'invalid_phone') helpers.setFieldError('clinicPhone', appError.message);
  if (appError?.code === 'invalid_location') helpers.setFieldError('clinicCity', appError.message);
};

/**
 * API field paths -> form field names, so server errors land on the right input
 * (e.g. `organization.code` -> `workspace`).
 */
export const TENANT_FIELD_MAP = {
  'organization.name': 'organizationName',
  'organization.code': 'workspace',
  'organization.clinicLimit': 'clinicLimit',
  'admin.fullName': 'adminName',
  'admin.email': 'adminEmail',
  'admin.temporaryPassword': 'adminPassword',
  ...Object.fromEntries(
    Object.entries(CLINIC_FIELD_MAP).map(([field, formField]) => [`clinic.${field}`, formField]),
  ),
};

/**
 * Permission catalogue -> modules: `[{ key, label, alwaysEnabled, permissions: [...] }]`, in
 * catalogue order, grouped by the stable `groupKey`.
 */
export const groupPermissionCatalogue = (catalogue = []) => {
  const groups = new Map();
  catalogue.forEach((item) => {
    const key = item.groupKey ?? item.group;
    if (!groups.has(key)) groups.set(key, { key, label: item.group, permissions: [] });
    groups.get(key).permissions.push(item);
  });
  return [...groups.values()].map((group) => ({
    ...group,
    alwaysEnabled: group.permissions.every((item) => item.alwaysEnabled),
  }));
};

/** "/riverbend-pt" link shown to the platform team. */
export const workspacePath = (workspace) => `/${workspace}`;

export const workspaceUrl = (workspace) =>
  typeof window === 'undefined'
    ? workspacePath(workspace)
    : `${window.location.origin}/${workspace}`;
