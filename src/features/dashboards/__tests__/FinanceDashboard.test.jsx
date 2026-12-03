import { screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { buildFinanceDashboard } from '@/mocks/data/dashboards/finance';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import { formatCurrency } from '@/utils/formatCurrency';
import FinanceDashboardPage from '../pages/FinanceDashboardPage';

const renderPage = ({ route = ROUTES.DASHBOARD_FINANCE, ...options } = {}) =>
  renderWithProviders(<FinanceDashboardPage />, {
    route,
    path: ROUTES.DASHBOARD_FINANCE,
    ...options,
  });

const findMetrics = () => screen.findByRole('region', { name: 'Financial metrics' });

const kpiCard = (metrics, title) =>
  within(metrics).getByRole('heading', { name: title }).closest('article');

const widget = (name) => screen.getByRole('heading', { name }).closest('section');

const OPEN_STATUSES = ['pending', 'partial', 'overdue'];

describe('FinanceDashboardPage', () => {
  it('renders the revenue-cycle KPIs and widgets for the default 30-day range', async () => {
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Finance Dashboard' }),
    ).toBeInTheDocument();

    const metrics = await findMetrics();
    ['Revenue', 'Collections', 'Collection Rate', 'Outstanding A/R', 'Avg Days to Pay'].forEach(
      (title) => expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );
    expect(
      within(kpiCard(metrics, 'Revenue')).getByText('vs previous 30 days'),
    ).toBeInTheDocument();

    [
      'Revenue vs Collections',
      'Payer Mix',
      'A/R Aging',
      'Revenue by Department',
      'Insurance Claims',
      'Top Outstanding Accounts',
      'Recent Payments',
    ].forEach((name) => expect(screen.getByRole('heading', { name })).toBeInTheDocument());

    expect(screen.getByRole('tab', { name: '30 Days' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/^Last 30 days/)).toBeInTheDocument();

    const claims = within(widget('Insurance Claims')).getByRole('list', {
      name: 'Claims by stage',
    });
    ['Submitted', 'Pending', 'Approved', 'Rejected'].forEach((label) =>
      expect(within(claims).getByText(label)).toBeInTheDocument(),
    );
    expect(screen.getByRole('progressbar', { name: /^Denial rate/ })).toBeInTheDocument();
  });

  it('keeps receivables consistent with the billing invoices', async () => {
    renderPage();
    const metrics = await findMetrics();

    const open = db.invoices.filter(
      (invoice) => OPEN_STATUSES.includes(invoice.status) && invoice.balance > 0,
    );
    const outstanding = open.reduce((sum, invoice) => sum + invoice.balance, 0);
    expect(
      within(kpiCard(metrics, 'Outstanding A/R')).getByText(
        formatCurrency(outstanding, { compact: true }),
      ),
    ).toBeInTheDocument();

    // Largest balance first, linking to the invoices list filtered by invoice number.
    const largest = [...open].sort((a, b) => b.balance - a.balance)[0];
    const table = widget('Top Outstanding Accounts');
    const [, firstRow] = within(table).getAllByRole('row');
    expect(within(firstRow).getByText(largest.patientName)).toBeInTheDocument();
    expect(within(firstRow).getByText(formatCurrency(largest.balance))).toBeInTheDocument();
    expect(
      within(firstRow).getByRole('link', { name: new RegExp(largest.invoiceNumber) }),
    ).toHaveAttribute('href', `${ROUTES.BILLING_INVOICES}?search=${largest.invoiceNumber}`);
  });

  it('refetches and updates when the range changes', async () => {
    const { user } = renderPage();
    await findMetrics();
    const revenue30 = buildFinanceDashboard(new URLSearchParams({ range: '30d' })).summary.revenue;
    const revenue90 = buildFinanceDashboard(new URLSearchParams({ range: '90d' })).summary.revenue;
    expect(
      within(
        kpiCard(screen.getByRole('region', { name: 'Financial metrics' }), 'Revenue'),
      ).getByText(formatCurrency(revenue30, { compact: true })),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: '90 Days' }));

    expect(await screen.findByText(/^Last 90 days/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '90 Days' })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() =>
      expect(
        within(
          kpiCard(screen.getByRole('region', { name: 'Financial metrics' }), 'Revenue'),
        ).getByText(formatCurrency(revenue90, { compact: true })),
      ).toBeInTheDocument(),
    );
  });

  it('reads the range from the URL', async () => {
    renderPage({ route: `${ROUTES.DASHBOARD_FINANCE}?range=1y` });
    expect(await screen.findByText(/^Last 12 months/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '12 Months' })).toHaveAttribute('aria-selected', 'true');
  });

  it('falls back to 30 days for an unknown ?range value', async () => {
    renderPage({ route: `${ROUTES.DASHBOARD_FINANCE}?range=forever` });
    expect(await screen.findByText(/^Last 30 days/)).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/finance'), () => fail(503, 'down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load the finance dashboard' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('finance mock builder', () => {
  it('rejects an invalid range with a 400', () => {
    expect(() => buildFinanceDashboard(new URLSearchParams({ range: '2w' }))).toThrow(
      expect.objectContaining({ status: 400, message: 'Invalid range' }),
    );
  });
});
