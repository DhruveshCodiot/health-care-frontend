import { DEFAULT_CLINIC_COUNTRY, defaultTimezone } from '@/features/tenants/tenantConstants';
import { toClinicPayload } from '@/features/tenants/tenantHelpers';

const trim = (value) => (typeof value === 'string' ? value.trim() : value);

export const sameList = (a = [], b = []) => {
  const left = [...a].sort();
  const right = [...b].sort();
  return left.length === right.length && left.every((item, index) => item === right[index]);
};

/* ------------------------------------------------------------------ images */

/**
 * Adds `imageId` to an add / edit body only when the image changed: a new upload sends its new
 * id, removing the image sends null, and an untouched image is left out (stays as it is).
 */
export const withImageId = (payload, imageId, editing = null) => {
  const previous = editing?.imageId ?? null;
  return (imageId ?? null) === previous ? payload : { ...payload, imageId: imageId ?? null };
};

/* ------------------------------------------------------------ permissions */

/** Role permissions + a person's extras, without duplicates. */
export const combinePermissions = (base = [], extras = []) => [...new Set([...base, ...extras])];

/**
 * Catalogue groups limited to `keys`: `[{ key, label, permissions: [...] }]` - the summary
 * shown on role cards and in the user form.
 */
export const summarizeByGroup = (groups = [], keys = []) => {
  const granted = new Set(keys);
  return groups
    .map((group) => ({
      ...group,
      permissions: group.permissions.filter((item) => granted.has(item.key)),
    }))
    .filter((group) => group.permissions.length > 0);
};

/* ------------------------------------------------------------------ roles */

export const roleInitialValues = (role) => ({
  name: role?.name ?? '',
  description: role?.description ?? '',
  // Only what the organization has enabled can be shown and sent.
  permissions: role?.effectivePermissions ?? [],
});

export const toRolePayload = (values) => ({
  name: trim(values.name),
  description: trim(values.description) ?? '',
  permissions: values.permissions,
});

/* ---------------------------------------------------------------- clinics */

/** Clinic -> the shared clinic form fields (`clinicName`, `clinicAddress`, ...). */
export const clinicFormValues = (clinic, template) => ({
  clinicName: clinic?.name ?? '',
  clinicPhone: clinic?.phoneNumber ?? '',
  clinicPhoneCountryId:
    (clinic ? (clinic.phoneCountryId ?? clinic.countryId) : template?.countryId) ??
    DEFAULT_CLINIC_COUNTRY.id,
  clinicAddress: clinic?.address ?? '',
  // clinics saved before location ids existed are US clinics
  clinicCountryId: (clinic ? clinic.countryId : template?.countryId) ?? DEFAULT_CLINIC_COUNTRY.id,
  clinicCity: clinic?.city ?? template?.city ?? '',
  // the city id comes with the city it belongs to
  clinicCityId: (clinic ? clinic.cityId : template?.cityId) ?? '',
  clinicState: clinic?.state ?? template?.state ?? '',
  clinicPostalCode: clinic?.postalCode ?? '',
  clinicTimezone: clinic?.timezone ?? template?.timezone ?? defaultTimezone(),
  image: clinic?.imageId ?? null,
});

/** Edit body: everything but the code, which never changes. */
export const toClinicUpdatePayload = (values) => {
  // the time zone is not in the form: an edit leaves the stored one as it is
  const {
    code: _code,
    timezone: _timezone,
    ...payload
  } = toClinicPayload(values, {
    forUpdate: true,
  });
  return payload;
};

/* ------------------------------------------------------------------ users */

/** New users start with no role, no extra permissions and no clinic selected. */
export const userInitialValues = (user) =>
  user
    ? {
        name: user.name,
        email: user.email,
        roleId: user.roleId,
        extraPermissions: user.extraPermissions,
        allClinics: user.allClinics,
        clinicIds: user.clinicIds,
        image: user.imageId ?? null,
      }
    : {
        name: '',
        email: '',
        credentialType: 'none',
        roleId: '',
        extraPermissions: [],
        allClinics: false,
        clinicIds: [],
        password: '',
        confirmPassword: '',
        image: null,
      };

/** API field -> form field, so server validation lands on the right input. */
export const USER_FIELD_MAP = Object.freeze({
  fullName: 'name',
  roleIds: 'roleId',
  temporaryPassword: 'password',
  branchAccess: 'clinicIds',
  'branchAccess.clinicIds': 'clinicIds',
  imageId: 'image',
});

const toBranchAccess = (values) =>
  values.allClinics
    ? { mode: 'all', clinicIds: [] }
    : { mode: 'selected', clinicIds: values.clinicIds };

/**
 * Form values -> API body. `rolePermissions` = the chosen role's permissions: extras the role
 * already gives are dropped. Editing sends only what changed (name, role, extras, clinics).
 */
export const toUserPayload = (values, rolePermissions = [], editing = null) => {
  const fromRole = new Set(rolePermissions);
  const extraPermissions = (values.extraPermissions ?? []).filter((key) => !fromRole.has(key));
  const branchAccess = toBranchAccess(values);
  if (!editing) {
    return {
      fullName: trim(values.name),
      email: trim(values.email).toLowerCase(),
      temporaryPassword: values.password,
      roleIds: [values.roleId],
      extraPermissions,
      branchAccess,
      credentialType: values.credentialType || 'none',
    };
  }
  const changes = {};
  const fullName = trim(values.name);
  if (fullName && fullName !== editing.name) changes.fullName = fullName;
  if (values.roleId !== editing.roleId) changes.roleIds = [values.roleId];
  if (!sameList(extraPermissions, editing.extraPermissions))
    changes.extraPermissions = extraPermissions;
  if (
    values.allClinics !== editing.allClinics ||
    !sameList(branchAccess.clinicIds, editing.clinicIds)
  )
    changes.branchAccess = branchAccess;
  return changes;
};

/** "All clinics", or the names of the clinics the person can work at. */
export const clinicAccessLabel = (user, clinicNames = {}) => {
  if (user.allClinics) return 'All clinics';
  if (user.clinicIds.length === 0) return 'No clinic';
  const names = user.clinicIds.map((id) => clinicNames[id]).filter(Boolean);
  return names.length > 0 ? names.join(', ') : `${user.clinicIds.length} clinics`;
};
