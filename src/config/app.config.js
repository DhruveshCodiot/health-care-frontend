import { ENV } from './env';

export const APP_CONFIG = Object.freeze({
  name: ENV.appName,
  shortName: 'MediCare',
  tagline: 'Hospital Management System',
  hospitalName: 'MediCare General Hospital',
  supportEmail: 'support@medicare.example.com',
  version: '1.0.0',
  locale: 'en-US',
  currency: 'USD',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  pagination: {
    defaultPage: 1,
    defaultLimit: 10,
    limitOptions: [10, 20, 50, 100],
  },
  searchDebounceMs: 350,
  toastDurationMs: 4500,
  dashboardRanges: [
    { value: '7d', label: '7 Days' },
    { value: '30d', label: '30 Days' },
    { value: '90d', label: '90 Days' },
    { value: '1y', label: '1 Year' },
  ],
});
