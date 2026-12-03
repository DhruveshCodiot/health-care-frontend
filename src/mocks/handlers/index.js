import { ENV } from '@/config/env';
import { authSessionHandlers } from '../auth/authMock';
import { admissionHandlers } from './admissionHandlers';
import { appointmentHandlers } from './appointmentHandlers';
import { authHandlers } from './authHandlers';
import { bedHandlers } from './bedHandlers';
import { billingHandlers } from './billingHandlers';
import { dashboardHandlers } from './dashboardHandlers';
import { departmentHandlers } from './departmentHandlers';
import { doctorHandlers } from './doctorHandlers';
import { emailSettingsHandlers } from './emailSettingsHandlers';
import { fileHandlers } from './fileHandlers';
import { formHandlers } from './formHandlers';
import { laboratoryHandlers } from './laboratoryHandlers';
import { locationHandlers } from './locationHandlers';
import { messageHandlers } from './messageHandlers';
import { organizationHandlers } from './organizationHandlers';
import { notificationHandlers } from './notificationHandlers';
import { patientHandlers } from './patientHandlers';
import { platformHandlers } from './platformHandlers';
import { pharmacyHandlers } from './pharmacyHandlers';
import { reportHandlers } from './reportHandlers';
import { roleDashboardHandlers } from './roleDashboardHandlers';
import { searchHandlers } from './searchHandlers';
import { settingsHandlers } from './settingsHandlers';
import { staffHandlers } from './staffHandlers';
import { templateHandlers } from './templateHandlers';
import { tenantHandlers } from './tenantHandlers';

/**
 * All mock endpoints. Within each feature file, specific routes (e.g. `/appointments/calendar`)
 * are declared before generic `/:id` routes because MSW uses the first match.
 */
/** Hospital-data mocks: on when enabled for the environment, and always in tests. */
const domainHandlers = (handlerSet) => (ENV.enableMockApi || ENV.isTest ? handlerSet : []);

export const handlers = [
  // Sign-in / session: the real API by default; the offline mock only when enabled.
  ...(ENV.mockAuth ? authSessionHandlers : []),
  ...domainHandlers(authHandlers),
  ...domainHandlers(dashboardHandlers),
  ...domainHandlers(roleDashboardHandlers),
  ...domainHandlers(searchHandlers),
  ...domainHandlers(notificationHandlers),
  ...domainHandlers(messageHandlers),
  ...domainHandlers(patientHandlers),
  ...domainHandlers(appointmentHandlers),
  ...domainHandlers(doctorHandlers),
  ...domainHandlers(departmentHandlers),
  ...domainHandlers(admissionHandlers),
  ...domainHandlers(bedHandlers),
  ...domainHandlers(pharmacyHandlers),
  ...domainHandlers(laboratoryHandlers),
  ...domainHandlers(billingHandlers),
  ...domainHandlers(staffHandlers),
  ...domainHandlers(reportHandlers),
  ...domainHandlers(settingsHandlers),
  // Platform console: the real API. These mocks (same paths and shapes) only answer in tests
  // and in the offline mock-auth mode, where there is no API session to call it with.
  ...(ENV.mockAuth || ENV.isTest
    ? [
        ...tenantHandlers,
        ...platformHandlers,
        ...organizationHandlers,
        ...fileHandlers,
        ...locationHandlers,
      ]
    : []),
  // E-mail settings (platform + per tenant): on the real API since 2026-11-26; this mock (same
  // paths and shapes) only answers in tests and the offline mock-auth mode.
  ...(ENV.mockAuth || ENV.isTest ? emailSettingsHandlers : []),
  // Care templates: mock data only for now (contract: docs/backend/care-templates.md).
  ...(ENV.enableMockApi || ENV.mockAuth || ENV.isTest ? templateHandlers : []),
  // Dynamic forms: mock data only for now (contract: docs/backend/dynamic-forms.md).
  ...(ENV.enableMockApi || ENV.mockAuth || ENV.isTest ? formHandlers : []),
];
