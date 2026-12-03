import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { BED_STATUS } from '@/constants/status';
import { ROUTES } from '@/constants/routes';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import BedManagementDashboardPage from '../pages/BedManagementDashboardPage';
import { describeTurnover, formatDuration } from '../utils/bedManagement';

const renderPage = (options) =>
  renderWithProviders(<BedManagementDashboardPage />, {
    route: ROUTES.DASHBOARD_BED_MANAGEMENT,
    path: ROUTES.DASHBOARD_BED_MANAGEMENT,
    ...options,
  });

const findMetrics = () => screen.findByRole('region', { name: 'Capacity metrics' });

/** The StatCard <article> for a KPI title. */
const kpiCard = (metrics, title) =>
  within(metrics).getByRole('heading', { name: title }).closest('article');

/** The widget <section> (Card) for a heading. */
const widget = (name) => screen.getByRole('heading', { name }).closest('section');

const countBeds = (status) => db.beds.filter((bed) => bed.status === status).length;

describe('BedManagementDashboardPage', () => {
  it('renders the capacity KPIs and every widget from the mock API', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Bed Management' })).toBeInTheDocument();

    const metrics = await findMetrics();
    [
      'Bed Occupancy',
      'Available Beds',
      'Awaiting a Bed',
      'Discharges Today',
      'Cleaning / Maintenance',
    ].forEach((title) =>
      expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );

    [
      'Occupancy Trend & Forecast',
      'Capacity Alerts',
      'Occupancy by Ward',
      'Bed Turnover Time',
      'Admission Queue',
      'Cleaning & Turnover Queue',
      'Expected Discharges Today',
    ].forEach((name) => expect(screen.getByRole('heading', { name })).toBeInTheDocument());

    // Links to the bed-by-bed map rather than duplicating it.
    expect(screen.getByRole('link', { name: 'Bed map' })).toHaveAttribute('href', ROUTES.BEDS);
    expect(screen.getByRole('link', { name: 'Open bed map' })).toHaveAttribute('href', ROUTES.BEDS);
  });

  it('keeps KPI counts consistent with the shared beds collection', async () => {
    renderPage();
    const metrics = await findMetrics();

    const total = db.beds.length;
    const occupancy = ((countBeds(BED_STATUS.OCCUPIED) / total) * 100).toFixed(1);
    expect(
      within(kpiCard(metrics, 'Bed Occupancy')).getByText(`${occupancy}%`),
    ).toBeInTheDocument();
    expect(
      within(kpiCard(metrics, 'Available Beds')).getByText(String(countBeds(BED_STATUS.AVAILABLE))),
    ).toBeInTheDocument();
    expect(
      within(kpiCard(metrics, 'Cleaning / Maintenance')).getByText(
        String(countBeds(BED_STATUS.CLEANING) + countBeds(BED_STATUS.MAINTENANCE)),
      ),
    ).toBeInTheDocument();

    // One housekeeping row per bed in cleaning.
    const cleaningRows = within(widget('Cleaning & Turnover Queue')).getAllByRole('row');
    expect(cleaningRows).toHaveLength(countBeds(BED_STATUS.CLEANING) + 1);
  });

  it('lists the admission queue with source, waiting time and urgent requests first', async () => {
    renderPage();
    await findMetrics();

    const queue = widget('Admission Queue');
    const [, ...rows] = within(queue).getAllByRole('row');
    expect(rows.length).toBeGreaterThan(0);
    expect(within(rows[0]).getByText('Urgent')).toBeInTheDocument();
    rows.forEach((row) => {
      expect(within(row).getByText(/^(ED|Elective|Transfer)$/)).toBeInTheDocument();
      expect(within(row).getByText(/^since /)).toBeInTheDocument();
    });

    const pendingCard = kpiCard(
      screen.getByRole('region', { name: 'Capacity metrics' }),
      'Awaiting a Bed',
    );
    expect(within(pendingCard).getByText(String(rows.length))).toBeInTheDocument();
  });

  it('raises a capacity alert when a ward reaches 90% occupancy', async () => {
    const icuBeds = db.beds.filter((bed) => bed.wardKey === 'icu');
    const snapshot = icuBeds.map((bed) => ({ bed, status: bed.status }));
    icuBeds.forEach((bed) => {
      if (bed.status === BED_STATUS.AVAILABLE) bed.status = BED_STATUS.OCCUPIED;
    });
    try {
      renderPage();
      await findMetrics();

      const alerts = within(widget('Capacity Alerts')).getByRole('list', {
        name: 'Capacity alerts',
      });
      const icuAlert = within(alerts).getByText('ICU').closest('li');
      expect(within(icuAlert).getByText(/beds occupied/)).toBeInTheDocument();
      expect(within(icuAlert).getByText(/Critical|Near capacity/)).toBeInTheDocument();
      expect(screen.queryByText(/All wards below/)).not.toBeInTheDocument();
    } finally {
      snapshot.forEach(({ bed, status }) => {
        bed.status = status;
      });
    }
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/bed-management'), () => fail(503, 'down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load bed management' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('bed management selectors', () => {
  it('describes housekeeping progress against its target', () => {
    expect(describeTurnover(10, 45)).toMatchObject({ state: 'on_track', label: 'On track' });
    expect(describeTurnover(40, 45)).toMatchObject({ state: 'due', label: 'Due in 5 min' });
    expect(describeTurnover(70, 45)).toMatchObject({
      state: 'overdue',
      label: 'Over target by 25 min',
    });
    expect(formatDuration(95)).toBe('1h 35m');
  });
});
