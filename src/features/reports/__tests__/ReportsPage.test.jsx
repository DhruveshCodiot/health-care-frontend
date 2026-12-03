import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, within } from '@/test/testUtils';
import ReportsPage from '../pages/ReportsPage';

const statCard = (title) =>
  screen.getByRole('heading', { name: title, level: 3 }).closest('article');

describe('ReportsPage', () => {
  it('renders the catalog and generates the selected report', async () => {
    const { user } = renderWithProviders(<ReportsPage />, { route: '/reports?type=revenue' });

    expect(screen.getByRole('button', { name: /revenue/i, pressed: true })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Total billed', level: 3 }),
    ).toBeInTheDocument();
    expect(within(statCard('Total billed')).getByText(/\$/)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Revenue by department' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /lab turnaround/i }));
    expect(
      await screen.findByRole('heading', { name: 'Tests completed', level: 3 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Turnaround by test' })).toBeInTheDocument();
  });

  it('blocks an inverted date range', async () => {
    renderWithProviders(<ReportsPage />, {
      route: '/reports?type=admissions&from=2026-06-30&to=2026-06-01',
    });

    expect(
      await screen.findByText('Start date must be on or before the end date'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeDisabled();
  });
});
