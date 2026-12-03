import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import BillingPage from '../pages/BillingPage';

const statCard = (title) =>
  screen.getByRole('heading', { name: title, level: 3 }).closest('article');

describe('BillingPage', () => {
  it('shows revenue KPI cards with currency values', async () => {
    renderWithProviders(<BillingPage />, { route: '/billing' });

    const titles = ['Total Revenue', 'Collected', 'Outstanding', 'Overdue'];
    titles.forEach((title) => expect(statCard(title)).toBeInTheDocument());

    await waitFor(() => expect(statCard('Total Revenue')).not.toHaveAttribute('aria-busy'));
    titles.forEach((title) =>
      expect(within(statCard(title)).getByText(/\$[\d,.]+[KM]?/)).toBeInTheDocument(),
    );
    expect(within(statCard('Overdue')).getByText(/overdue invoice/)).toBeInTheDocument();
  });

  it('switches the time range and loads the activity tabs', async () => {
    const { user } = renderWithProviders(<BillingPage />, { route: '/billing' });

    const yearOption = screen.getByRole('radio', { name: '1 Year' });
    await user.click(yearOption);
    expect(yearOption).toHaveAttribute('aria-checked', 'true');
    expect(await screen.findByText('Monthly billed vs collected')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /insurance claims/i }));
    expect(await screen.findByRole('table', { name: 'Insurance claims' })).toBeInTheDocument();
    expect((await screen.findAllByText(/^CLM-/)).length).toBeGreaterThan(0);
  });
});
