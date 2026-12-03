import { describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { ROLES } from '@/constants/roles';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { formatCurrency } from '@/utils/formatCurrency';
import InvoicesPage from '../pages/InvoicesPage';

const ROUTE = '/billing/invoices';
/** Form-heavy flows type a lot; allow headroom when the whole suite runs in parallel. */
const FORM_TEST_TIMEOUT = 20_000;

/** First page as the API returns it (newest first). */
const firstPage = () =>
  [...db.invoices].sort((a, b) => new Date(b.issuedAt) - new Date(a.issuedAt)).slice(0, 10);

const toastTitles = (store) => store.getState().notifications.toasts.map((toast) => toast.title);

const findRow = async (invoiceNumber) => (await screen.findByText(invoiceNumber)).closest('tr');

describe('InvoicesPage', () => {
  it('renders the invoice register from the API', async () => {
    renderWithProviders(<InvoicesPage />, { route: ROUTE });

    const [first] = firstPage();
    const row = await findRow(first.invoiceNumber);
    expect(within(row).getByText(first.patientName)).toBeInTheDocument();
    expect(within(row).getAllByText(formatCurrency(first.total)).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /create invoice/i })).toBeInTheDocument();
  });

  it(
    'records a payment and settles the invoice',
    async () => {
      const invoice = firstPage().find(
        (candidate) => candidate.balance > 0 && candidate.status !== 'refunded',
      );
      const { user, store } = renderWithProviders(<InvoicesPage />, { route: ROUTE });

      const row = await findRow(invoice.invoiceNumber);
      await user.click(within(row).getByRole('button', { name: 'Record Payment' }));

      const dialog = await screen.findByRole('dialog', { name: 'Record Payment' });
      expect(within(dialog).getByLabelText(/^amount/i)).toHaveValue(invoice.balance);

      // Amount above the balance is rejected client-side.
      const amount = within(dialog).getByLabelText(/^amount/i);
      await user.clear(amount);
      await user.type(amount, String(invoice.balance + 100));
      await user.selectOptions(within(dialog).getByLabelText(/payment method/i), 'cash');
      await user.click(within(dialog).getByRole('button', { name: 'Record Payment' }));
      expect(
        await within(dialog).findByText('Amount cannot exceed the outstanding balance'),
      ).toBeInTheDocument();

      await user.clear(amount);
      await user.type(amount, String(invoice.balance));
      await user.click(within(dialog).getByRole('button', { name: 'Record Payment' }));

      await waitFor(() => expect(toastTitles(store)).toContain('Payment recorded successfully'));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Record Payment' })).not.toBeInTheDocument(),
      );

      const updated = db.invoices.find((candidate) => candidate.id === invoice.id);
      expect(updated.balance).toBe(0);
      expect(updated.status).toBe('paid');
      expect(
        db.payments.some(
          (payment) => payment.invoiceId === invoice.id && payment.method === 'cash',
        ),
      ).toBe(true);
    },
    FORM_TEST_TIMEOUT,
  );

  it('deletes an invoice after confirmation', async () => {
    const invoice = firstPage()[2];
    const { user, store } = renderWithProviders(<InvoicesPage />, { route: ROUTE });

    const row = await findRow(invoice.invoiceNumber);
    await user.click(within(row).getByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Invoice?' });
    expect(within(dialog).getByText('This action cannot be undone.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(toastTitles(store)).toContain('Invoice deleted successfully'));
    await waitFor(() => expect(screen.queryByText(invoice.invoiceNumber)).not.toBeInTheDocument());
    expect(db.invoices.some((candidate) => candidate.id === invoice.id)).toBe(false);
  });

  it(
    'creates an invoice with live totals from dynamic line items',
    async () => {
      const patient = db.patients[3];
      const { user, store } = renderWithProviders(<InvoicesPage />, { route: ROUTE });

      await user.click(screen.getByRole('button', { name: /create invoice/i }));
      const dialog = await screen.findByRole('dialog', { name: 'Create Invoice' });

      await within(dialog).findByRole('option', { name: new RegExp(patient.id) });
      await user.selectOptions(within(dialog).getByLabelText(/^patient/i), patient.id);
      expect(within(dialog).getByLabelText(/^department/i)).toHaveValue(patient.departmentId);

      await user.type(within(dialog).getByLabelText('Item 1 description'), 'Consultation fee');
      await user.type(within(dialog).getByLabelText('Item 1 unit price'), '200');
      await user.click(within(dialog).getByRole('button', { name: /add line item/i }));
      await user.type(within(dialog).getByLabelText('Item 2 description'), 'Laboratory tests');
      await user.clear(within(dialog).getByLabelText('Item 2 quantity'));
      await user.type(within(dialog).getByLabelText('Item 2 quantity'), '2');
      await user.type(within(dialog).getByLabelText('Item 2 unit price'), '50');

      // 200 + 2 x 50 = 300 subtotal, 5% tax = 15, total 315.
      const totals = within(dialog).getByLabelText('Invoice totals');
      expect(within(totals).getByText('$300.00')).toBeInTheDocument();
      expect(within(totals).getByText('$15.00')).toBeInTheDocument();
      expect(within(totals).getByText('$315.00')).toBeInTheDocument();

      await user.click(within(dialog).getByRole('button', { name: 'Create Invoice' }));

      await waitFor(() => expect(toastTitles(store)).toContain('Invoice created successfully'));
      const created = db.invoices.find(
        (invoice) => invoice.patientId === patient.id && invoice.total === 315,
      );
      expect(created).toMatchObject({
        status: 'pending',
        balance: 315,
        patientName: patient.name,
        items: expect.any(Array),
      });
      expect(created.items).toHaveLength(2);
    },
    FORM_TEST_TIMEOUT,
  );

  it('hides write actions from read-only roles', async () => {
    renderWithProviders(<InvoicesPage />, { route: ROUTE, role: ROLES.RECEPTIONIST });

    const [first] = firstPage();
    const row = await findRow(first.invoiceNumber);
    expect(within(row).getByRole('button', { name: 'View' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /create invoice/i })).not.toBeInTheDocument();
  });
});
