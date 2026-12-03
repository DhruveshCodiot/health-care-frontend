import { describe, expect, it } from 'vitest';
import { fireEvent, renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { db } from '@/mocks/db';
import '@/mocks/data/pharmacy';
import { toInputDate } from '@/utils/formatDate';
import { PRESCRIPTION_STATUS } from '../pharmacyConstants';
import PharmacyPage from '../pages/PharmacyPage';

const toastTitles = (store) => store.getState().notifications.toasts.map((toast) => toast.title);
const firstMedicineByName = () => [...db.medicines].sort((a, b) => a.name.localeCompare(b.name))[0];
const nextYear = () => toInputDate(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000));

const dispensablePrescription = () =>
  db.prescriptions.find(
    (rx) =>
      rx.status === PRESCRIPTION_STATUS.PENDING &&
      rx.items.every((item) => {
        const medicine = db.medicines.find((med) => med.id === item.medicineId);
        return (
          medicine && medicine.stock >= item.quantity && new Date(medicine.expiryDate) > new Date()
        );
      }),
  );

describe('PharmacyPage', () => {
  it('renders the pharmacy widgets and medicine inventory', async () => {
    const medicine = firstMedicineByName();
    renderWithProviders(<PharmacyPage />);

    expect(screen.getByRole('heading', { name: 'Pharmacy', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText(medicine.name)).toBeInTheDocument();
    expect(screen.getByText(medicine.genericName)).toBeInTheDocument();
    for (const title of [
      'Total Medicines',
      'Low Stock',
      'Expiring Soon',
      "Today's Prescriptions",
    ]) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    }
    expect(
      screen.getByRole('progressbar', { name: `${medicine.name} stock level` }),
    ).toBeInTheDocument();
  });

  it('restocks a medicine', async () => {
    const medicine = firstMedicineByName();
    const before = new Date(medicine.expiryDate) < new Date() ? 0 : medicine.stock;
    const { user, store } = renderWithProviders(<PharmacyPage />);

    const row = (await screen.findByText(medicine.name)).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Restock' }));

    const dialog = await screen.findByRole('dialog', { name: `Restock ${medicine.name}` });
    const quantity = within(dialog).getByLabelText(/quantity received/i);
    await user.clear(quantity);
    await user.type(quantity, '250');
    await user.type(within(dialog).getByLabelText(/batch number/i), 'B26X0001');
    fireEvent.change(within(dialog).getByLabelText(/batch expiry date/i), {
      target: { value: nextYear() },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Restock' }));

    await waitFor(() => expect(toastTitles(store)).toContain('Medicine restocked successfully'));
    expect(medicine.stock).toBe(before + 250);
    expect(medicine.batchNumber).toBe('B26X0001');
  });

  it('validates the add medicine form', async () => {
    const { user } = renderWithProviders(<PharmacyPage />);

    await user.click(screen.getByRole('button', { name: 'Add Medicine' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Medicine' });
    await user.click(within(dialog).getByRole('button', { name: /add medicine/i }));

    expect(await within(dialog).findByText('Medicine name is required')).toBeInTheDocument();
    expect(within(dialog).getByText('Category is required')).toBeInTheDocument();
    expect(within(dialog).getByText('Unit price is required')).toBeInTheDocument();
  });

  it('dispenses a pending prescription after confirmation', async () => {
    const prescription = dispensablePrescription();
    const { user, store } = renderWithProviders(<PharmacyPage />);

    await user.click(screen.getByRole('tab', { name: /prescriptions/i }));
    await user.type(await screen.findByRole('searchbox', { name: 'Search' }), prescription.id);
    const row = (await screen.findByText(prescription.id)).closest('tr');
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
    await user.click(within(row).getByRole('button', { name: 'Dispense' }));

    const confirm = await screen.findByRole('alertdialog', { name: 'Dispense prescription?' });
    await user.click(within(confirm).getByRole('button', { name: 'Dispense' }));

    await waitFor(() =>
      expect(toastTitles(store)).toContain('Prescription dispensed successfully'),
    );
    expect(prescription.status).toBe(PRESCRIPTION_STATUS.DISPENSED);
  });
});
