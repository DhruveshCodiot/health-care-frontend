import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { db } from '@/mocks/db';
import { buildPatientPortalDashboard } from '@/mocks/data/dashboards/patientPortal';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import PatientPortalDashboardPage from '../pages/PatientPortalDashboardPage';
import { formatReferenceRange, getRefillMeta } from '../utils/patientPortal';

const renderPage = ({ query = '', ...options } = {}) =>
  renderWithProviders(<PatientPortalDashboardPage />, {
    route: `${ROUTES.DASHBOARD_PATIENT_PORTAL}${query}`,
    path: ROUTES.DASHBOARD_PATIENT_PORTAL,
    ...options,
  });

describe('PatientPortalDashboardPage', () => {
  it('previews the default patient with every portal widget', async () => {
    const expected = buildPatientPortalDashboard(new URLSearchParams());
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Patient Portal' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: `Welcome back, ${expected.patient.firstName}` }),
    ).toBeInTheDocument();
    expect(screen.getByText(expected.patient.bloodGroup)).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(expected.patient.id)).length).toBeGreaterThan(0);

    [
      'Upcoming Appointments',
      'Active Medications',
      'Recent Test Results',
      'Vitals Trend',
      'Billing Summary',
      'Care Team',
      'Messages',
    ].forEach((title) => expect(screen.getByRole('heading', { name: title })).toBeInTheDocument());

    const upcoming = screen.getByRole('list', { name: 'Upcoming appointments' });
    expect(
      within(upcoming).getAllByText(expected.upcomingAppointments[0].doctorName).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /pay now/i })).toBeDisabled();

    const picker = screen.getByLabelText('Viewing as');
    expect(picker).toHaveValue(expected.patient.id);
    expect(within(picker).getAllByRole('option')).toHaveLength(expected.patientOptions.length);
  });

  it('switches the previewed patient', async () => {
    const expected = buildPatientPortalDashboard(new URLSearchParams());
    const other = expected.patientOptions.find((option) => option.value !== expected.patient.id);
    const otherPatient = db.patients.find((patient) => patient.id === other.value);
    const { user } = renderPage();

    await screen.findByRole('heading', { name: `Welcome back, ${expected.patient.firstName}` });
    await user.selectOptions(screen.getByLabelText('Viewing as'), other.value);

    expect(
      await screen.findByRole('heading', { name: `Welcome back, ${otherPatient.firstName}` }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Viewing as')).toHaveValue(other.value);
  });

  it('explains patient-only actions with a toast instead of acting', async () => {
    const { user, store } = renderPage();
    const [reschedule] = await screen.findAllByRole('button', { name: /^Reschedule appointment/ });
    await user.click(reschedule);
    expect(store.getState().notifications.toasts.at(-1)).toMatchObject({
      type: 'info',
      title: 'Reschedule is a patient action',
    });
  });

  it('returns 404 for an unknown patient id', async () => {
    renderPage({ query: '?patientId=PT-0000' });
    expect(
      await screen.findByRole('heading', { name: 'Unable to load this dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not found/i)).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/patient-portal'), () => fail(503, 'upstream down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load this dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('patient portal utils', () => {
  it('formats reference ranges', () => {
    expect(formatReferenceRange({ low: 3.5, high: 5.1, unit: 'mmol/L' })).toBe('3.5 – 5.1 mmol/L');
    expect(formatReferenceRange({ low: 0, high: 34, unit: 'ng/L' })).toBe('< 34 ng/L');
  });

  it('flags refills that need attention', () => {
    expect(getRefillMeta(0).variant).toBe('danger');
    expect(getRefillMeta(1).label).toBe('1 refill left');
    expect(getRefillMeta(3).variant).toBe('neutral');
  });
});
