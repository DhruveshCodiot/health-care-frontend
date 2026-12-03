import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_MODULES,
  normalizePlatformPermissions,
  platformPermission,
} from '@/constants/platformPermissions';
import { PHONE_COUNTRY_IDS, phoneDigits, toPhonePayload } from '@/utils/phone';
import { STATUS } from './platformConstants';

const trim = (value) => (typeof value === 'string' ? value.trim() : value);

/* ------------------------------------------------------------------ roles */

export const roleInitialValues = (role) => ({
  name: role?.name ?? '',
  description: role?.description ?? '',
  status: role?.status ?? STATUS.ACTIVE,
  permissions: role?.permissions ?? [],
});

/** Create / edit body. Status is not part of it: it has its own activate / deactivate call. */
export const toRolePayload = (values) => ({
  name: trim(values.name),
  description: trim(values.description) ?? '',
  permissions: normalizePlatformPermissions(values.permissions),
});

/**
 * Toggle one cell of the permission matrix and keep the row consistent: turning on any
 * action also turns on View; turning View off clears the whole module.
 */
export const togglePermission = (permissions, moduleKey, action, on) => {
  const module = PLATFORM_MODULES.find((item) => item.key === moduleKey);
  const granted = new Set(permissions);
  if (on) {
    granted.add(platformPermission(moduleKey, action));
    granted.add(platformPermission(moduleKey, 'view'));
  } else if (action === 'view') {
    module.actions.forEach((item) => granted.delete(platformPermission(moduleKey, item)));
  } else {
    granted.delete(platformPermission(moduleKey, action));
  }
  return normalizePlatformPermissions([...granted]);
};

/** Turn every action of a module (or of every module, without `moduleKey`) on or off. */
export const setPermissionRow = (permissions, moduleKey, on) => {
  const modules = moduleKey
    ? PLATFORM_MODULES.filter((item) => item.key === moduleKey)
    : PLATFORM_MODULES;
  const keys = modules.flatMap((module) =>
    module.actions.map((action) => platformPermission(module.key, action)),
  );
  const granted = new Set(permissions);
  keys.forEach((key) => (on ? granted.add(key) : granted.delete(key)));
  return normalizePlatformPermissions([...granted]);
};

/** Short summary per module, e.g. [{ label: 'Tenants', actions: ['View', 'Create'] }]. */
export const summarizePermissions = (permissions = []) =>
  PLATFORM_MODULES.map((module) => ({
    key: module.key,
    label: module.label,
    actions: module.actions.filter((action) =>
      permissions.includes(platformPermission(module.key, action)),
    ),
  })).filter((module) => module.actions.length > 0);

export const permissionCount = (permissions = []) =>
  `${permissions.length} of ${ALL_PLATFORM_PERMISSIONS.length}`;

/** "Full access" / "Read only" / "Custom" - a quick label for the role list. */
export const accessLevel = (permissions = []) => {
  if (permissions.length === ALL_PLATFORM_PERMISSIONS.length) return 'Full access';
  if (permissions.length > 0 && permissions.every((item) => item.endsWith('.view')))
    return 'Read only';
  return 'Custom';
};

/* ------------------------------------------------------------------ staff */

export const staffInitialValues = (member) =>
  member
    ? {
        name: member.name,
        email: member.email,
        phone: member.phone ?? '',
        phoneCountryId: member.phoneCountryId ?? PHONE_COUNTRY_IDS.US,
        title: member.title ?? '',
        roleId: member.roleId,
        extraPermissions: member.extraPermissions ?? [],
        image: member.imageId ?? null,
      }
    : {
        name: '',
        email: '',
        phone: '',
        phoneCountryId: PHONE_COUNTRY_IDS.US,
        title: '',
        roleId: '',
        extraPermissions: [],
        image: null,
        status: STATUS.ACTIVE,
        password: '',
        confirmPassword: '',
      };

/** API field -> form field, so server validation lands on the right input. */
export const STAFF_FIELD_MAP = Object.freeze({
  fullName: 'name',
  platformRoleId: 'roleId',
  temporaryPassword: 'password',
  phoneCountryId: 'phoneCountryId',
  imageId: 'image',
});

const sameList = (a = [], b = []) => {
  const left = [...a].sort();
  const right = [...b].sort();
  return left.length === right.length && left.every((item, index) => item === right[index]);
};

/**
 * Form values -> API body. New staff: the full profile, status and temporary password.
 * Editing: only the fields that changed (the API refuses any change to your own access, so
 * unchanged role / permissions must not be re-sent); `null` clears phone or title.
 */
export const toStaffPayload = (values, editing = null) => {
  const profile = {
    fullName: trim(values.name),
    email: trim(values.email).toLowerCase(),
    phone: phoneDigits(values.phone),
    title: trim(values.title) ?? '',
    platformRoleId: values.roleId,
    extraPermissions: normalizePlatformPermissions(values.extraPermissions ?? []),
  };
  if (!editing) {
    return {
      fullName: profile.fullName,
      email: profile.email,
      ...toPhonePayload(values.phoneCountryId, values.phone),
      ...(profile.title ? { title: profile.title } : {}),
      platformRoleId: profile.platformRoleId,
      extraPermissions: profile.extraPermissions,
      status: values.status === STATUS.INACTIVE ? 'suspended' : 'active',
      temporaryPassword: values.password,
    };
  }
  const changes = {};
  if (profile.fullName !== editing.name) changes.fullName = profile.fullName;
  if (profile.email !== editing.email) changes.email = profile.email;
  // a changed number or country goes as both; an emptied phone as `phone: null`
  const countryChanged =
    Number(values.phoneCountryId) !== Number(editing.phoneCountryId ?? PHONE_COUNTRY_IDS.US);
  if (profile.phone !== phoneDigits(editing.phone) || (profile.phone && countryChanged))
    Object.assign(changes, toPhonePayload(values.phoneCountryId, values.phone, { clear: true }));
  if (profile.title !== (editing.title ?? '')) changes.title = profile.title || null;
  if (profile.platformRoleId !== editing.roleId) changes.platformRoleId = profile.platformRoleId;
  if (!sameList(profile.extraPermissions, normalizePlatformPermissions(editing.extraPermissions)))
    changes.extraPermissions = profile.extraPermissions;
  return changes;
};
