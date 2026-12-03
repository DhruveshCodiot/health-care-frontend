import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { ROLES } from '@/constants/roles';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import DashboardPage from '../pages/DashboardPage';

const renderDashboard = (options) =>
  renderWithProviders(<DashboardPage />, {
    route: ROUTES.DASHBOARD,
    path: ROUTES.DASHBOARD,
    ...options,
  });

describe('DashboardPage', () => {
  it('renders the hospital overview with KPI cards from the API', async () => {
    renderDashboard();
    expect(screen.getByRole('heading', { name: 'Hospital Overview' })).toBeInTheDocument();

    const metrics = await screen.findByRole('region', { name: 'Key metrics' });
    ['Active Patients', 'Admissions Today', 'Available Beds', 'Appointments Today'].forEach(
      (title) => {
        expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument();
      },
    );
    expect(within(metrics).getByText(/occupied/)).toBeInTheDocument();
  });

  it('shows widgets for admissions, beds, appointments, activity and billing', async () => {
    renderDashboard();
    expect(
      await screen.findByRole('heading', { name: 'Admissions & Discharges' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bed Occupancy' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Upcoming Appointments' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recent Activity' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Billing Summary' })).toBeInTheDocument();
    expect(screen.getByText('Lab results ready')).toBeInTheDocument();
  });

  it('switches the admissions range', async () => {
    const { user, store } = renderDashboard();
    await screen.findByRole('heading', { name: 'Admissions & Discharges' });
    await user.click(screen.getByRole('tab', { name: '30 Days' }));
    await vi.waitFor(() => expect(store.getState().dashboard.admissionsTrend).toHaveLength(30));
    expect(screen.getByRole('tab', { name: '30 Days' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboard'), () => fail(503, 'upstream down')));
    renderDashboard();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load the dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('hides the New Appointment action for roles without permission', async () => {
    renderDashboard({ role: ROLES.ACCOUNTANT });
    await screen.findByRole('region', { name: 'Key metrics' });
    expect(screen.queryByRole('link', { name: /new appointment/i })).not.toBeInTheDocument();
  });
});
