import { http } from 'msw';
import { PERMISSIONS } from '@/constants/permissions';
import { hasPermission } from '@/utils/permissions';
import { db } from '../db';
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  defaultNotificationPreferences,
  hospitalSettings,
  notificationPreferences,
} from '../data/settings';
import { getRequestUser, toPublicUser } from '../session';
import { apiUrl, fail, latency, ok, unauthorized, validationError } from '../utils';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s\-().]{7,20}$/;
const MAX_AVATAR_LENGTH = 3 * 1024 * 1024; // ~2 MB image as a data URL
const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Australia/Sydney',
];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AED', 'CAD', 'AUD'];
const DATE_FORMATS = ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'];

const forbidden = () => fail(403, "You don't have permission to perform this action.");

const requireUser = (request) => getRequestUser(request);

// ---------- Validation ----------
const validateSettings = (payload) => {
  const errors = [];
  const name = String(payload.hospitalName ?? '').trim();
  if (name.length < 2) errors.push({ field: 'hospitalName', message: 'Hospital name is required' });
  if (payload.contactEmail && !EMAIL_PATTERN.test(payload.contactEmail)) {
    errors.push({ field: 'contactEmail', message: 'Enter a valid email' });
  }
  if (payload.contactPhone && !PHONE_PATTERN.test(payload.contactPhone)) {
    errors.push({ field: 'contactPhone', message: 'Enter a valid phone number' });
  }
  if (!TIMEZONES.includes(payload.timezone))
    errors.push({ field: 'timezone', message: 'Select a supported timezone' });
  if (!CURRENCIES.includes(payload.currency))
    errors.push({ field: 'currency', message: 'Select a supported currency' });
  if (!DATE_FORMATS.includes(payload.dateFormat))
    errors.push({ field: 'dateFormat', message: 'Select a date format' });
  const duration = Number(payload.defaultAppointmentDuration);
  if (!Number.isInteger(duration) || duration < 5 || duration > 240) {
    errors.push({
      field: 'defaultAppointmentDuration',
      message: 'Duration must be between 5 and 240 minutes',
    });
  }
  return errors;
};

const validateProfile = (payload, user) => {
  const errors = [];
  ['firstName', 'lastName'].forEach((field) => {
    const value = String(payload[field] ?? '').trim();
    if (value.length < 2)
      errors.push({
        field,
        message: `${field === 'firstName' ? 'First' : 'Last'} name is required`,
      });
  });
  const email = String(payload.email ?? '')
    .trim()
    .toLowerCase();
  if (!EMAIL_PATTERN.test(email)) errors.push({ field: 'email', message: 'Enter a valid email' });
  else if (
    db.users.some(
      (candidate) => candidate.id !== user.id && candidate.email.toLowerCase() === email,
    )
  ) {
    errors.push({ field: 'email', message: 'This email is already used by another account' });
  }
  if (payload.phone && !PHONE_PATTERN.test(payload.phone))
    errors.push({ field: 'phone', message: 'Enter a valid phone number' });
  if (
    payload.avatar &&
    (typeof payload.avatar !== 'string' || payload.avatar.length > MAX_AVATAR_LENGTH)
  ) {
    errors.push({ field: 'avatar', message: 'Profile photo must be an image under 2 MB' });
  }
  return errors;
};

const sanitisePreferences = (input = {}) =>
  Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((category) => [
      category,
      Object.fromEntries(
        NOTIFICATION_CHANNELS.map((channel) => [channel, Boolean(input?.[category]?.[channel])]),
      ),
    ]),
  );

const preferencesFor = (userId) => {
  if (!notificationPreferences.has(userId))
    notificationPreferences.set(userId, defaultNotificationPreferences());
  return notificationPreferences.get(userId);
};

export const settingsHandlers = [
  // ---------- Organisation settings ----------
  http.get(apiUrl('/settings'), async ({ request }) => {
    await latency();
    if (!requireUser(request)) return unauthorized();
    return ok({ ...hospitalSettings }, { message: 'Settings fetched successfully' });
  }),

  http.put(apiUrl('/settings'), async ({ request }) => {
    await latency();
    const user = requireUser(request);
    if (!user) return unauthorized();
    if (!hasPermission(toPublicUser(user), PERMISSIONS.SETTINGS_WRITE)) return forbidden();
    const payload = await request.json();
    const errors = validateSettings(payload);
    if (errors.length) return validationError(errors);
    Object.assign(hospitalSettings, {
      hospitalName: payload.hospitalName.trim(),
      contactEmail: String(payload.contactEmail ?? '').trim(),
      contactPhone: String(payload.contactPhone ?? '').trim(),
      address: String(payload.address ?? '').trim(),
      timezone: payload.timezone,
      currency: payload.currency,
      dateFormat: payload.dateFormat,
      defaultAppointmentDuration: Number(payload.defaultAppointmentDuration),
      updatedAt: new Date().toISOString(),
      updatedBy: `${user.firstName} ${user.lastName}`,
    });
    return ok({ ...hospitalSettings }, { message: 'Settings updated successfully' });
  }),

  // ---------- Profile (specific sub-routes first) ----------
  http.get(apiUrl('/profile/notifications'), async ({ request }) => {
    await latency();
    const user = requireUser(request);
    if (!user) return unauthorized();
    return ok(preferencesFor(user.id));
  }),

  http.put(apiUrl('/profile/notifications'), async ({ request }) => {
    await latency();
    const user = requireUser(request);
    if (!user) return unauthorized();
    const preferences = sanitisePreferences(await request.json());
    notificationPreferences.set(user.id, preferences);
    return ok(preferences, { message: 'Notification preferences updated successfully' });
  }),

  http.get(apiUrl('/profile'), async ({ request }) => {
    await latency();
    const user = requireUser(request);
    if (!user) return unauthorized();
    return ok(toPublicUser(user));
  }),

  http.put(apiUrl('/profile'), async ({ request }) => {
    await latency();
    const user = requireUser(request);
    if (!user) return unauthorized();
    const payload = await request.json();
    const errors = validateProfile(payload, user);
    if (errors.length) return validationError(errors);

    const index = db.users.findIndex((candidate) => candidate.id === user.id);
    const updated = {
      ...db.users[index],
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: String(payload.phone ?? '').trim(),
      department: String(payload.department ?? '').trim(),
      // Role and status are managed by administrators and are never changed here.
      ...(payload.avatar !== undefined ? { avatar: payload.avatar || null } : {}),
    };
    db.users[index] = updated;
    return ok(toPublicUser(updated), { message: 'Profile updated successfully' });
  }),
];
