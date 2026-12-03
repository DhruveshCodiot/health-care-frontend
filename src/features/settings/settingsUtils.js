import { ROLE_LABELS } from '@/constants/roles';
import { STATUS_META } from '@/constants/status';
import { getFullName, humanize } from '@/utils/helpers';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_CHANNELS } from './settingsConstants';

/** Read a File as a base64 data URL (used for the profile photo payload). */
export const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

// ---------- General settings ----------
export const toSettingsFormValues = (settings = {}) => ({
  hospitalName: settings.hospitalName ?? '',
  contactEmail: settings.contactEmail ?? '',
  contactPhone: settings.contactPhone ?? '',
  address: settings.address ?? '',
  timezone: settings.timezone ?? '',
  currency: settings.currency ?? '',
  dateFormat: settings.dateFormat ?? '',
  defaultAppointmentDuration: settings.defaultAppointmentDuration
    ? String(settings.defaultAppointmentDuration)
    : '',
});

export const toSettingsPayload = (values) => ({
  ...values,
  hospitalName: values.hospitalName.trim(),
  contactEmail: values.contactEmail.trim(),
  contactPhone: values.contactPhone.trim(),
  address: values.address.trim(),
  defaultAppointmentDuration: Number(values.defaultAppointmentDuration),
});

// ---------- Profile ----------
export const toProfileFormValues = (profile = {}) => ({
  firstName: profile.firstName ?? '',
  lastName: profile.lastName ?? '',
  email: profile.email ?? '',
  phone: profile.phone ?? '',
  department: profile.department ?? '',
  avatar: null,
  removeAvatar: false,
});

/**
 * Form values -> PUT /profile payload. `avatar` is only sent when it changes:
 * a data URL for a new photo, an empty string to remove the current one.
 */
export const toProfilePayload = async (values) => {
  const payload = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: values.phone.trim(),
    department: values.department.trim(),
  };
  if (values.avatar) payload.avatar = await fileToDataUrl(values.avatar);
  else if (values.removeAvatar) payload.avatar = '';
  return payload;
};

const CREDENTIAL_LABELS = Object.freeze({
  PT: 'PT - Physical Therapist',
  PTA: 'PTA - Physical Therapist Assistant',
  MA: 'MA - Medical Assistant',
});

/** The role as the session knows it: platform role, organization admin or role codes. */
const sessionRoleLabel = (user, organization) => {
  if (user.platformRole?.name) return user.platformRole.name;
  if (user.isSuperAdmin) return 'Super admin';
  const codes = organization?.roleCodes ?? [];
  if (codes.length > 0) return codes.map((code) => humanize(code)).join(', ');
  if (organization?.isOrgAdmin) return 'Organization admin';
  return ROLE_LABELS[user.role] ?? 'Member';
};

/**
 * The signed-in user's own profile, from the current session (`auth.user` and the selected
 * organization) - the data the API signed them in with, not a mock record.
 */
export const toSessionProfile = (user = {}, organization = null) => {
  const access = organization?.branchAccess;
  const clinicIds = access?.mode === 'selected' ? (access.clinicIds ?? []) : [];
  let clinicsLabel = '';
  if (access?.mode === 'all') clinicsLabel = 'All clinics';
  else if (access?.mode === 'selected')
    clinicsLabel = `${clinicIds.length} ${clinicIds.length === 1 ? 'clinic' : 'clinics'}`;
  const isPlatform = !organization && Boolean(user.isPlatformStaff);
  return {
    name: user.fullName || getFullName(user) || user.email || '',
    email: user.email ?? '',
    avatar: user.avatar ?? null,
    roleLabel: sessionRoleLabel(user, organization),
    isPlatform,
    organizationName: organization?.name ?? (isPlatform ? 'Platform team' : '—'),
    workspace: organization?.code ? `/${organization.code}` : '',
    clinicIds,
    clinicsLabel,
    credentialLabel: CREDENTIAL_LABELS[organization?.credentialType] ?? '',
  };
};

/** Read-only account facts shown beside the profile form. */
export const getAccountSummary = (profile) => ({
  name: getFullName(profile),
  roleLabel: ROLE_LABELS[profile?.role] ?? humanize(profile?.role ?? ''),
  statusLabel: STATUS_META[profile?.status]?.label ?? humanize(profile?.status ?? ''),
});

// ---------- Notifications ----------
/** Normalise API preferences into a complete category x channel matrix of booleans. */
export const toPreferenceValues = (preferences = {}) =>
  Object.fromEntries(
    NOTIFICATION_CATEGORIES.map(({ key }) => [
      key,
      Object.fromEntries(
        NOTIFICATION_CHANNELS.map((channel) => [
          channel.key,
          Boolean(preferences?.[key]?.[channel.key]),
        ]),
      ),
    ]),
  );

/** Whether every category has the given channel enabled (for "toggle column" controls). */
export const isChannelFullyEnabled = (values, channelKey) =>
  NOTIFICATION_CATEGORIES.every(({ key }) => values?.[key]?.[channelKey]);

export const setChannelForAll = (values, channelKey, enabled) =>
  Object.fromEntries(
    NOTIFICATION_CATEGORIES.map(({ key }) => [key, { ...values[key], [channelKey]: enabled }]),
  );
