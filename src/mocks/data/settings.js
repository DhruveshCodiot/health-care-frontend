import { daysFromNow } from '../random';

/** Organisation-wide preferences (single record). */
export const hospitalSettings = {
  hospitalName: 'MediCare General Hospital',
  contactEmail: 'info@medicare.example.com',
  contactPhone: '+1 555 010 0000',
  address: '1200 Lakeview Dr, Springfield, IL 62701',
  timezone: 'America/Chicago',
  currency: 'USD',
  dateFormat: 'MM/DD/YYYY',
  defaultAppointmentDuration: 30,
  updatedAt: daysFromNow(-12),
  updatedBy: 'Alex Morgan',
};

export const NOTIFICATION_CATEGORIES = [
  'appointments',
  'labResults',
  'billing',
  'admissions',
  'system',
];
export const NOTIFICATION_CHANNELS = ['email', 'sms', 'inApp'];

/** Sensible defaults: in-app for everything, email for most, SMS only for time-critical events. */
export const defaultNotificationPreferences = () => ({
  appointments: { email: true, sms: true, inApp: true },
  labResults: { email: true, sms: false, inApp: true },
  billing: { email: true, sms: false, inApp: true },
  admissions: { email: false, sms: false, inApp: true },
  system: { email: true, sms: false, inApp: true },
});

/** Per-user notification preferences, created lazily. */
export const notificationPreferences = new Map();
