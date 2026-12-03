import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { ROLES } from '@/constants/roles';
import { ADMISSION_STATUS, BED_STATUS } from '@/constants/status';
import { db } from '@/mocks/db';
import { admissions } from '@/mocks/data/admissions';
import AdmissionsPage from '../pages/AdmissionsPage';

const latestActiveAdmission = () =>
  admissions
    .filter((admission) => admission.status === ADMISSION_STATUS.ADMITTED)
    .sort((a, b) => new Date(b.admittedAt) - new Date(a.admittedAt))[0];

const toastTitles = (store) => store.getState().notifications.toasts.map((toast) => toast.title);

describe('AdmissionsPage', () => {
  it('renders the census and current inpatients from the API', async () => {
    const expected = latestActiveAdmission();
    renderWithProviders(<AdmissionsPage />);

    expect(screen.getByRole('heading', { name: 'Admissions', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText(expected.id)).toBeInTheDocument();
    const row = screen.getByText(expected.id).closest('tr');
    expect(within(row).getByText(expected.bedNumber)).toBeInTheDocument();
    expect(screen.getByText('Current Inpatients')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /new admission/i })).toBeInTheDocument();
  });

  it('discharges a patient and releases the bed for cleaning', async () => {
    const admission = latestActiveAdmission();
    const { user, store } = renderWithProviders(<AdmissionsPage />);

    const row = (await screen.findByText(admission.id)).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Discharge' }));

    const dialog = await screen.findByRole('alertdialog', {
      name: new RegExp(`discharge ${admission.patientName}`, 'i'),
    });
    await user.type(
      within(dialog).getByLabelText(/discharge summary/i),
      'Recovered well on IV antibiotics, switched to oral therapy.',
    );
    await user.click(within(dialog).getByRole('button', { name: /discharge patient/i }));

    await waitFor(() => expect(toastTitles(store)).toContain('Patient discharged successfully'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(admission.status).toBe(ADMISSION_STATUS.DISCHARGED);
    const bed = db.beds.find((item) => item.id === admission.bedId);
    expect(bed.status).toBe(BED_STATUS.CLEANING);
    expect(bed.patientId).toBeNull();
  });

  it('validates the new admission form before submitting', async () => {
    const { user } = renderWithProviders(<AdmissionsPage />);

    await user.click(screen.getByRole('button', { name: /new admission/i }));
    const dialog = await screen.findByRole('dialog', { name: /new admission/i });
    const submit = await within(dialog).findByRole('button', { name: /admit patient/i });
    await user.click(submit);

    expect(await within(dialog).findByText('Patient is required')).toBeInTheDocument();
    expect(within(dialog).getByText('Department is required')).toBeInTheDocument();
    expect(within(dialog).getByText('Bed is required')).toBeInTheDocument();
    expect(within(dialog).getByText('Reason for admission is required')).toBeInTheDocument();
  });

  it('hides write actions for read-only roles', async () => {
    const expected = latestActiveAdmission();
    renderWithProviders(<AdmissionsPage />, { role: ROLES.RECEPTIONIST });

    await screen.findByText(expected.id);
    expect(screen.queryByRole('button', { name: /new admission/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Discharge' })).not.toBeInTheDocument();
  });
});
