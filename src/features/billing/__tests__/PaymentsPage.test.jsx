import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { calculateInvoiceTotals, canAcceptPayment, toFormikErrors } from '../billingUtils';
import PaymentsPage from '../pages/PaymentsPage';

describe('PaymentsPage', () => {
  it('shows collection KPIs and the payment history', async () => {
    const { user } = renderWithProviders(<PaymentsPage />, { route: '/billing/payments' });

    ["Today's Collections", 'This Month', 'Refunds', 'Failed Payments'].forEach((title) =>
      expect(screen.getByRole('heading', { name: title, level: 3 })).toBeInTheDocument(),
    );
    expect((await screen.findAllByText(/^PAY-/)).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText('Status'), 'failed');
    await waitFor(() => {
      const rows = screen.getAllByRole('row').slice(1);
      expect(rows.length).toBeGreaterThan(0);
      rows.forEach((row) => expect(within(row).getByText('Failed')).toBeInTheDocument());
    });
  });
});

describe('billing utils', () => {
  it('calculates invoice totals with discount before tax', () => {
    const items = [
      { quantity: 2, unitPrice: 100 },
      { quantity: '1', unitPrice: '50.5' },
    ];
    expect(calculateInvoiceTotals(items, { discountPercent: 10, taxRate: 5 })).toEqual({
      subtotal: 250.5,
      discount: 25.05,
      tax: 11.27,
      total: 236.72,
    });
    expect(calculateInvoiceTotals([{ quantity: '', unitPrice: '' }])).toEqual({
      subtotal: 0,
      discount: 0,
      tax: 0,
      total: 0,
    });
  });

  it('only accepts payments on open invoices with a balance', () => {
    expect(canAcceptPayment({ status: 'partial', balance: 10 })).toBe(true);
    expect(canAcceptPayment({ status: 'paid', balance: 0 })).toBe(false);
    expect(canAcceptPayment({ status: 'refunded', balance: 10 })).toBe(false);
  });

  it('maps API field paths onto nested Formik errors', () => {
    expect(
      toFormikErrors({ 'items.1.unitPrice': 'Required', patientId: 'Select a patient' }),
    ).toEqual({
      items: [undefined, { unitPrice: 'Required' }],
      patientId: 'Select a patient',
    });
  });
});
