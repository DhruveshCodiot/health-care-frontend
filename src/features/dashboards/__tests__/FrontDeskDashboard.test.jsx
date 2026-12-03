import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { ROLES } from '@/constants/roles';
import { server } from '@/mocks/server';
import { apiUrl, fail, ok } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import FrontDeskDashboardPage from '../pages/FrontDeskDashboardPage';
import { applyCheckIns, summarizeQueue } from '../utils/frontDesk';

const MINUTE_MS = 60 * 1000;
const minutesAgo = (minutes) => new Date(Date.now() - minutes * MINUTE_MS).toISOString();

const visit = (overrides) => ({
  kind: 'appointment',
  appointmentId: overrides.id,
  doctorId: 'DR-101',
  doctorName: 'Dr. Sarah Smith',
  departmentName: 'Emergency',
  reason: 'Follow-up',
  duration: 15,
  appointmentTime: minutesAgo(-30),
  arrivalAt: null,
  waitMinutes: null,
  ...overrides,
});

/** Fixed payload so the queue does not depend on the time of day the suite runs. */
const FIXTURE = {
  stats: {
    appointmentsToday: 3,
    checkedIn: 1,
    waitingNow: 1,
    avgWaitMinutes: 25,
    walkIns: 1,
    noShows: 0,
  },
  queue: [
    visit({ id: 'AP-1', token: 'A-01', patientId: 'PT-1001', patientName: 'Jane Expected' }),
    visit({
      id: 'AP-2',
      token: 'A-02',
      patientId: 'PT-1002',
      patientName: 'Long Waiter',
      appointmentTime: minutesAgo(10),
      arrivalAt: minutesAgo(25),
      waitMinutes: 25,
      status: 'waiting',
    }),
    visit({
      id: 'WALKIN-1',
      token: 'W-01',
      kind: 'walk_in',
      appointmentId: null,
      appointmentTime: null,
      patientId: 'PT-1003',
      patientName: 'Walk In',
      arrivalAt: minutesAgo(40),
      waitMinutes: 12,
      status: 'completed',
    }),
  ].map((item) => ({ status: 'expected', ...item })),
  doctors: [
    {
      id: 'DR-101',
      name: 'Dr. Sarah Smith',
      departmentName: 'Emergency',
      specialization: 'Emergency Medicine',
      room: 'EMR-243',
      status: 'available',
      note: null,
      patientsWaiting: 1,
      nextFreeSlot: minutesAgo(-15),
    },
  ],
  appointmentsByHour: [
    { hour: 9, booked: 2, walkIns: 1 },
    { hour: 10, booked: 1, walkIns: 0 },
  ],
  recentRegistrations: [
    {
      id: 'PT-1300',
      name: 'Newest Patient',
      age: 30,
      gender: 'female',
      phone: '',
      insuranceProvider: 'Aetna',
      createdAt: minutesAgo(60),
    },
  ],
  generatedAt: new Date().toISOString(),
};

const renderPage = (options) =>
  renderWithProviders(<FrontDeskDashboardPage />, {
    route: ROUTES.DASHBOARD_FRONT_DESK,
    path: ROUTES.DASHBOARD_FRONT_DESK,
    ...options,
  });

const useFixture = () => server.use(http.get(apiUrl('/dashboards/front-desk'), () => ok(FIXTURE)));

describe('FrontDeskDashboardPage', () => {
  it('renders KPIs, the queue, doctor board and quick actions from the API', async () => {
    renderPage({ role: ROLES.RECEPTIONIST });
    expect(screen.getByRole('heading', { level: 1, name: 'Front Desk' })).toBeInTheDocument();

    const metrics = await screen.findByRole('region', { name: 'Key metrics' });
    ['Appointments today', 'Checked in', 'Waiting now', 'Avg wait', 'Walk-ins'].forEach((title) =>
      expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );

    expect(screen.getByRole('table', { name: 'Check-in queue' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Doctor availability' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Today by Hour' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Recent registrations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register patient/i })).toHaveAttribute(
      'href',
      ROUTES.PATIENT_NEW,
    );
    expect(screen.getByRole('link', { name: /book appointment/i })).toHaveAttribute(
      'href',
      ROUTES.APPOINTMENT_NEW,
    );
  });

  it('flags long waits with text, not colour alone', async () => {
    useFixture();
    renderPage();
    const queue = await screen.findByRole('table', { name: 'Check-in queue' });
    const row = within(queue).getByText('Long Waiter').closest('tr');
    expect(within(row).getByText('Long wait')).toBeInTheDocument();
    expect(within(row).getByText('Waiting')).toBeInTheDocument();
  });

  it('checks in an expected patient optimistically', async () => {
    useFixture();
    const { user, store } = renderPage();
    const queue = await screen.findByRole('table', { name: 'Check-in queue' });
    const metrics = screen.getByRole('region', { name: 'Key metrics' });
    const checkedInCard = within(metrics)
      .getByRole('heading', { name: 'Checked in' })
      .closest('article');
    expect(within(checkedInCard).getByText('2')).toBeInTheDocument();

    await user.click(within(queue).getByRole('button', { name: 'Check in Jane Expected' }));

    const row = within(queue).getByText('Jane Expected').closest('tr');
    expect(within(row).getByText('Arrived')).toBeInTheDocument();
    expect(within(queue).queryByRole('button', { name: /check in/i })).not.toBeInTheDocument();
    expect(within(checkedInCard).getByText('3')).toBeInTheDocument();
    expect(store.getState().notifications.toasts.at(-1)).toMatchObject({
      type: 'success',
      title: 'Patient checked in',
    });
  });

  it('opens the command palette from the search shortcut', async () => {
    useFixture();
    const { user, store } = renderPage();
    await user.click(await screen.findByRole('button', { name: /search/i }));
    expect(store.getState().ui.commandPaletteOpen).toBe(true);
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/front-desk'), () => fail(503, 'upstream down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load this dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('front desk utils', () => {
  it('sorts active visits first and recomputes queue figures after a check-in', () => {
    const now = Date.now();
    const queue = applyCheckIns(FIXTURE.queue, { 'AP-1': new Date(now).toISOString() }, now);
    expect(queue.map((item) => item.status)).toEqual(['waiting', 'arrived', 'completed']);
    expect(summarizeQueue(queue)).toMatchObject({ checkedIn: 3, waitingNow: 2, longWaits: 1 });
  });
});
