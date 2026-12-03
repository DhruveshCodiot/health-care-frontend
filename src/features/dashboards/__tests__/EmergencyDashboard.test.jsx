import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { buildEmergencyDashboard } from '@/mocks/data/dashboards/emergency';
import { server } from '@/mocks/server';
import { apiUrl, fail, ok } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import EmergencyDashboardPage from '../pages/EmergencyDashboardPage';

const renderPage = (options) =>
  renderWithProviders(<EmergencyDashboardPage />, {
    route: ROUTES.DASHBOARD_EMERGENCY,
    path: ROUTES.DASHBOARD_EMERGENCY,
    ...options,
  });

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString();

const boardRow = (overrides) => ({
  id: 'EDV-1',
  bay: 'WR',
  area: 'Waiting room',
  patientId: 'PT-1001',
  patientName: 'Waiting Walker',
  age: 34,
  gender: 'female',
  esi: 3,
  complaint: 'Abdominal pain',
  mode: 'walk_in',
  arrivalAt: minutesAgo(95),
  waitMinutes: 95,
  targetMinutes: 30,
  overTarget: true,
  lengthOfStayMinutes: 95,
  clinicianId: null,
  clinicianName: null,
  status: 'waiting',
  ...overrides,
});

/** Real builder output with a controlled board so wait warnings are deterministic. */
const fixture = () => {
  const payload = buildEmergencyDashboard(new URLSearchParams(), {});
  return {
    ...payload,
    board: [
      boardRow(),
      boardRow({
        id: 'EDV-2',
        bay: 'M4',
        area: 'Majors',
        patientId: 'PT-1002',
        patientName: 'Treated Taylor',
        esi: 2,
        complaint: 'Chest pain - suspected ACS',
        mode: 'ambulance',
        waitMinutes: 6,
        targetMinutes: 10,
        overTarget: false,
        clinicianId: 'DR-101',
        clinicianName: 'Dr. Sarah Smith',
        status: 'in_treatment',
      }),
    ],
  };
};

describe('EmergencyDashboardPage', () => {
  it('renders ED KPIs, triage mix and live widgets from the API', async () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Emergency Department' })).toBeInTheDocument();

    const metrics = await screen.findByRole('region', { name: 'Emergency key metrics' });
    [
      'Patients in ED',
      'Waiting to Be Seen',
      'Avg Door-to-Doctor',
      'Left Without Being Seen',
      'Ambulances Inbound',
    ].forEach((title) =>
      expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );

    const triage = screen.getByRole('list', { name: 'Patients by triage level' });
    expect(within(triage).getAllByRole('listitem')).toHaveLength(5);
    ['Resuscitation', 'Emergent', 'Urgent', 'Less urgent', 'Non-urgent'].forEach((name) =>
      expect(within(triage).getByText(name)).toBeInTheDocument(),
    );

    [
      'Arrivals Today',
      'ED Tracking Board',
      'Inbound Ambulances',
      'Bed Requests & Boarding',
    ].forEach((title) => expect(screen.getByRole('heading', { name: title })).toBeInTheDocument());
    const board = screen.getByRole('table', { name: 'Emergency department tracking board' });
    expect(within(board).getAllByRole('row').length).toBeGreaterThan(1);
  });

  it('flags waits over the triage target and filters the board by status', async () => {
    server.use(http.get(apiUrl('/dashboards/emergency'), () => ok(fixture())));
    const { user } = renderPage();

    const board = await screen.findByRole('table', { name: 'Emergency department tracking board' });
    expect(within(board).getByText('Over target (30 min)')).toBeInTheDocument();
    expect(within(board).getByText('Target 10 min')).toBeInTheDocument();
    expect(within(board).getByText('Not yet assigned')).toBeInTheDocument();
    expect(screen.getByText('1 waiting over target')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^Waiting/ }));
    expect(within(board).getByText('Waiting Walker')).toBeInTheDocument();
    expect(within(board).queryByText('Treated Taylor')).not.toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/emergency'), () => fail(503, 'upstream down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load the emergency dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
