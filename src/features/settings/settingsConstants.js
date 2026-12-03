import { Bell, KeyRound, Mail, MessageSquare, Settings, Smartphone, User } from 'lucide-react';
import { ENV } from '@/config/env';
import { PERMISSIONS } from '@/constants/permissions';
import { PLATFORM_PERMISSIONS } from '@/constants/platformPermissions';
import { ROUTES } from '@/constants/routes';

/** Tabs shown at the top of every settings page. */
export const SETTINGS_TABS = Object.freeze([
  {
    key: 'general',
    label: 'General',
    path: ROUTES.SETTINGS,
    icon: Settings,
    permission: PERMISSIONS.SETTINGS_READ,
    end: true,
  },
  { key: 'profile', label: 'My Profile', path: ROUTES.SETTINGS_PROFILE, icon: User },
  { key: 'security', label: 'Security', path: ROUTES.SETTINGS_SECURITY, icon: KeyRound },
  { key: 'notifications', label: 'Notifications', path: ROUTES.SETTINGS_NOTIFICATIONS, icon: Bell },
  {
    // platform console only (SMTP / Amazon SES for platform e-mail and the tenants' default)
    key: 'email',
    label: 'Email configuration',
    path: ROUTES.SETTINGS_EMAIL,
    icon: Mail,
    platformOnly: true,
    platformPermission: PLATFORM_PERMISSIONS.TENANTS_VIEW,
  },
]);

export const TIMEZONE_OPTIONS = Object.freeze(
  [
    ['America/New_York', 'Eastern Time (New York)'],
    ['America/Chicago', 'Central Time (Chicago)'],
    ['America/Denver', 'Mountain Time (Denver)'],
    ['America/Los_Angeles', 'Pacific Time (Los Angeles)'],
    ['Europe/London', 'London (GMT/BST)'],
    ['Europe/Berlin', 'Central European Time (Berlin)'],
    ['Asia/Dubai', 'Gulf Standard Time (Dubai)'],
    ['Asia/Kolkata', 'India Standard Time (Kolkata)'],
    ['Asia/Singapore', 'Singapore Time'],
    ['Australia/Sydney', 'Australian Eastern Time (Sydney)'],
  ].map(([value, label]) => ({ value, label })),
);

export const CURRENCY_OPTIONS = Object.freeze(
  [
    ['USD', 'US Dollar (USD)'],
    ['EUR', 'Euro (EUR)'],
    ['GBP', 'British Pound (GBP)'],
    ['INR', 'Indian Rupee (INR)'],
    ['AED', 'UAE Dirham (AED)'],
    ['CAD', 'Canadian Dollar (CAD)'],
    ['AUD', 'Australian Dollar (AUD)'],
  ].map(([value, label]) => ({ value, label })),
);

export const DATE_FORMAT_OPTIONS = Object.freeze(
  ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'].map((value) => ({ value, label: value })),
);

export const APPOINTMENT_DURATION_OPTIONS = Object.freeze(
  [15, 20, 30, 45, 60, 90].map((minutes) => ({
    value: String(minutes),
    label: `${minutes} minutes`,
  })),
);

export const NOTIFICATION_CHANNELS = Object.freeze([
  { key: 'email', label: 'Email', icon: Mail },
  { key: 'sms', label: 'SMS', icon: Smartphone },
  { key: 'inApp', label: 'In-app', icon: MessageSquare },
]);

export const NOTIFICATION_CATEGORIES = Object.freeze([
  {
    key: 'appointments',
    label: 'Appointments',
    description: 'New bookings, reschedules and cancellations.',
  },
  {
    key: 'labResults',
    label: 'Lab results',
    description: 'Completed results and critical value alerts.',
  },
  {
    key: 'billing',
    label: 'Billing',
    description: 'Payments received, overdue invoices and refunds.',
  },
  { key: 'admissions', label: 'Admissions', description: 'Admissions, transfers and discharges.' },
  {
    key: 'system',
    label: 'System',
    description: 'Security alerts, maintenance and product updates.',
  },
]);

/**
 * "My profile" shows the signed-in user's own session data. Only the offline mock-auth mode
 * (and tests) use the editable mock profile, because there the session itself is a mock user.
 */
export const PROFILE_FROM_SESSION = !ENV.mockAuth && !ENV.isTest;

export const AVATAR_RULES = Object.freeze({
  maxSizeMb: 2,
  accept: 'image/png,image/jpeg,image/webp',
  types: ['image/png', 'image/jpeg', 'image/webp'],
});

export const SETTINGS_MESSAGES = Object.freeze({
  SETTINGS_SAVED: 'Settings updated successfully',
  PROFILE_SAVED: 'Profile updated successfully',
  PREFERENCES_SAVED: 'Notification preferences updated successfully',
  SESSION_REVOKED: 'Session signed out',
  READ_ONLY:
    'You have view-only access to hospital settings. Contact an administrator to make changes.',
});
