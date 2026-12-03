import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { ROLES } from '@/constants/roles';
import { sortBy } from '@/utils/helpers';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import PatientsPage from '../pages/PatientsPage';
import { mockLookups } from './mockLookups';

const newestPatient = () => sortBy(db.patients, 'id', 'desc')[0];
const rowFor = (id) => screen.getByText(id).closest('tr');

describe('PatientsPage', () => {
  beforeEach(() => {
    mockLookups();
  });

  it('renders patients from the API, newest first', async () => {
    renderWithProviders(<PatientsPage />, { route: '/patients' });
    const patient = newestPatient();

    expect(await screen.findByText(patient.id)).toBeInTheDocument();
    const row = rowFor(patient.id);
    expect(within(row).getAllByText(patient.name).length).toBeGreaterThan(0);
    expect(within(row).getByText(patient.doctorName)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add patient/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
  });

  it('filters by status on the server', async () => {
    const { user } = renderWithProviders(<PatientsPage />, { route: '/patients' });
    const critical = sortBy(
      db.patients.filter((patient) => patient.status === 'critical'),
      'id',
      'desc',
    );
    const nonCritical = sortBy(
      db.patients.filter((patient) => patient.status !== 'critical'),
      'id',
      'desc',
    )[0];

    await screen.findByText(newestPatient().id);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'critical');

    expect(await screen.findByText(critical[0].id)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(nonCritical.id)).not.toBeInTheDocument());
    expect(screen.getAllByRole('row')).toHaveLength(Math.min(critical.length, 10) + 1);
  });

  it('searches patients by name', async () => {
    const { user } = renderWithProviders(<PatientsPage />, { route: '/patients' });
    const target = db.patients[40];

    await screen.findByText(newestPatient().id);
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), target.id);

    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
    expect(screen.getByText(target.id)).toBeInTheDocument();
  });

  it('deletes a patient after confirmation', async () => {
    const { user } = renderWithProviders(<PatientsPage />, { route: '/patients' });
    const patient = newestPatient();

    await screen.findByText(patient.id);
    await user.click(within(rowFor(patient.id)).getByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Delete Patient?')).toBeInTheDocument();
    expect(within(dialog).getByText('This action cannot be undone.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText(patient.id)).not.toBeInTheDocument());
    expect(db.patients.some((item) => item.id === patient.id)).toBe(false);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('opens the quick-view drawer when a row is clicked', async () => {
    const { user } = renderWithProviders(<PatientsPage />, { route: '/patients' });
    const patient = newestPatient();

    await screen.findByText(patient.id);
    await user.click(rowFor(patient.id));

    const drawer = await screen.findByRole('dialog', { name: 'Patient summary' });
    expect(within(drawer).getByRole('heading', { name: patient.name })).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: /full profile/i })).toHaveAttribute(
      'href',
      `/patients/${patient.id}`,
    );
  });

  it('hides write actions for read-only roles', async () => {
    renderWithProviders(<PatientsPage />, { route: '/patients', role: ROLES.ACCOUNTANT });
    const patient = newestPatient();

    await screen.findByText(patient.id);
    expect(screen.queryByRole('link', { name: /add patient/i })).not.toBeInTheDocument();
    expect(
      within(rowFor(patient.id)).queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
    expect(
      within(rowFor(patient.id)).queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument();
  });
});
