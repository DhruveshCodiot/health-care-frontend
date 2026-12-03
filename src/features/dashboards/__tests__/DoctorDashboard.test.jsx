import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { ROLES } from '@/constants/roles';
import { db } from '@/mocks/db';
import { buildDoctorDashboard } from '@/mocks/data/dashboards/doctor';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import DoctorDashboardPage from '../pages/DoctorDashboardPage';
import { annotateSchedule, buildDoctorSubtitle, getGreeting } from '../utils/doctor';

const renderPage = ({ query = '', ...options } = {}) =>
  renderWithProviders(<DoctorDashboardPage />, {
    route: `${ROUTES.DASHBOARD_DOCTOR}${query}`,
    path: ROUTES.DASHBOARD_DOCTOR,
    ...options,
  });

const doctorUser = () => db.users.find((user) => user.id === 'USR-2');
const greetingFor = (lastName) =>
  new RegExp(`^Good (morning|afternoon|evening), Dr\\. ${lastName}$`);

describe('DoctorDashboardPage', () => {
  it('greets the signed-in doctor and shows their KPIs, rounds and day', async () => {
    const expected = buildDoctorDashboard(new URLSearchParams(), doctorUser());
    renderPage({ role: ROLES.DOCTOR });

    expect(
      await screen.findByRole('heading', { level: 1, name: greetingFor(expected.doctor.lastName) }),
    ).toBeInTheDocument();
    expect(screen.getByText(buildDoctorSubtitle(expected.doctor))).toBeInTheDocument();

    const metrics = screen.getByRole('region', { name: 'Key metrics' });
    ['My patients', 'Appointments today', 'Pending lab reviews', 'Completed today'].forEach(
      (title) => expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );

    const rounds = screen.getByRole('table', { name: "Today's ward rounds" });
    const firstRound = expected.rounds[0];
    expect(within(rounds).getByRole('link', { name: firstRound.patientName })).toHaveAttribute(
      'href',
      `/patients/${firstRound.patientId}`,
    );
    expect(within(rounds).getAllByText(firstRound.diagnosis).length).toBeGreaterThan(0);

    expect(screen.getByRole('heading', { name: "Today's Schedule" })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lab Results to Review' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tasks & Messages' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'This Week' })).toBeInTheDocument();

    // A doctor only ever sees their own dashboard.
    expect(screen.queryByLabelText('Viewing doctor')).not.toBeInTheDocument();
  });

  it('lets other staff switch between doctors', async () => {
    const [first, second] = db.doctors;
    const { user } = renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: greetingFor(first.lastName) }),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Viewing doctor'), second.id);
    expect(
      await screen.findByRole('heading', { level: 1, name: greetingFor(second.lastName) }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Viewing doctor')).toHaveValue(second.id);
  });

  it('opens the doctor from the ?doctorId= query', async () => {
    const doctor = db.doctors[4];
    renderPage({ query: `?doctorId=${doctor.id}` });
    expect(
      await screen.findByRole('heading', { level: 1, name: greetingFor(doctor.lastName) }),
    ).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/doctor'), () => fail(503, 'upstream down')));
    renderPage({ role: ROLES.DOCTOR });
    expect(
      await screen.findByRole('heading', { name: 'Unable to load this dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('doctor dashboard utils', () => {
  it('picks the greeting by time of day', () => {
    expect(getGreeting(new Date(2026, 6, 17, 8))).toBe('Good morning');
    expect(getGreeting(new Date(2026, 6, 17, 13))).toBe('Good afternoon');
    expect(getGreeting(new Date(2026, 6, 17, 19))).toBe('Good evening');
  });

  it('formats the subtitle as date · department · specialization', () => {
    expect(
      buildDoctorSubtitle(
        { departmentName: 'Cardiology', specialization: 'Chief of Medicine' },
        new Date(2026, 6, 17, 9),
      ),
    ).toBe('Friday, July 17, 2026 · Cardiology · Chief of Medicine');
  });

  it('marks the current and next visits on the timeline', () => {
    const at = (hour, minute = 0) => new Date(2026, 6, 17, hour, minute).toISOString();
    const items = annotateSchedule(
      [
        { id: 'a', date: at(9), duration: 30, status: 'completed' },
        { id: 'b', date: at(10), duration: 30, status: 'confirmed' },
        { id: 'c', date: at(11), duration: 30, status: 'cancelled' },
        { id: 'd', date: at(12), duration: 30, status: 'scheduled' },
        { id: 'e', date: at(13), duration: 30, status: 'scheduled' },
      ],
      new Date(2026, 6, 17, 10, 10).getTime(),
    );
    expect(items.map((item) => item.position)).toEqual([
      'past',
      'current',
      'upcoming',
      'next',
      'upcoming',
    ]);
  });
});
