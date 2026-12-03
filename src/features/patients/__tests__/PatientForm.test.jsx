import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test/testUtils';
import AddPatientPage from '../pages/AddPatientPage';
import EditPatientPage from '../pages/EditPatientPage';
import { mockLookups } from './mockLookups';

const detailsStub = { path: '/patients/:id', element: <p>Patient details page</p> };

describe('Add patient', () => {
  beforeEach(() => {
    mockLookups();
  });

  it('shows validation errors when submitted empty', async () => {
    const { user } = renderWithProviders(<AddPatientPage />, {
      route: '/patients/new',
      path: '/patients/new',
    });

    await user.click(screen.getByRole('button', { name: 'Create Patient' }));

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Phone is required')).toBeInTheDocument();
    expect(screen.getByText('Assigned doctor is required')).toBeInTheDocument();
  });

  it('creates a patient and opens the new record', async () => {
    const { user } = renderWithProviders(<AddPatientPage />, {
      route: '/patients/new',
      path: '/patients/new',
      extraRoutes: [detailsStub],
    });
    const doctor = db.doctors.find((item) => item.departmentId === 'DEP-02');
    const countBefore = db.patients.length;

    await screen.findByRole('option', { name: 'Cardiology' });
    await user.type(screen.getByLabelText(/^First name/), 'Jane');
    await user.type(screen.getByLabelText(/^Last name/), 'Doe');
    await user.selectOptions(screen.getByLabelText(/^Gender/), 'female');
    fireEvent.change(screen.getByLabelText(/^Date of birth/), { target: { value: '1988-04-12' } });
    await user.type(screen.getAllByLabelText(/^Phone/)[0], '+1 555 010 2030');
    await user.type(screen.getByLabelText(/^Email/), 'jane.doe@example.com');
    await user.selectOptions(screen.getByLabelText(/^Department/), 'DEP-02');
    await user.selectOptions(screen.getByLabelText(/^Assigned doctor/), doctor.id);
    await user.type(screen.getByLabelText('Allergies'), 'Penicillin{enter}');

    await user.click(screen.getByRole('button', { name: 'Create Patient' }));

    expect(await screen.findByText('Patient details page')).toBeInTheDocument();
    expect(db.patients).toHaveLength(countBefore + 1);
    const created = db.patients[0];
    expect(created).toMatchObject({
      name: 'Jane Doe',
      gender: 'female',
      doctorId: doctor.id,
      doctorName: doctor.name,
      departmentName: 'Cardiology',
      allergies: ['Penicillin'],
    });
    expect(created.age).toBeGreaterThan(30);
  });

  it('shows the server error when the email is already registered', async () => {
    const { user } = renderWithProviders(<AddPatientPage />, {
      route: '/patients/new',
      path: '/patients/new',
    });
    const existing = db.patients[5];
    const doctor = db.doctors[0];

    await screen.findByRole('option', { name: 'Cardiology' });
    await user.type(screen.getByLabelText(/^First name/), 'Sam');
    await user.type(screen.getByLabelText(/^Last name/), 'Lee');
    await user.selectOptions(screen.getByLabelText(/^Gender/), 'male');
    fireEvent.change(screen.getByLabelText(/^Date of birth/), { target: { value: '1975-01-30' } });
    await user.type(screen.getAllByLabelText(/^Phone/)[0], '+1 555 010 9999');
    await user.type(screen.getByLabelText(/^Email/), existing.email);
    await user.selectOptions(screen.getByLabelText(/^Assigned doctor/), doctor.id);

    await user.click(screen.getByRole('button', { name: 'Create Patient' }));

    expect(await screen.findByText('A patient with this email already exists')).toBeInTheDocument();
    expect(screen.getByText('Please correct the highlighted fields.')).toBeInTheDocument();
  });
});

describe('Edit patient', () => {
  beforeEach(() => {
    mockLookups();
  });

  it('loads the patient and saves changes', async () => {
    const patient = db.patients.find((item) => item.id === 'PT-1001');
    const { user } = renderWithProviders(<EditPatientPage />, {
      route: '/patients/PT-1001/edit',
      path: '/patients/:id/edit',
      extraRoutes: [detailsStub],
    });

    expect(await screen.findByDisplayValue(patient.firstName)).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Save Changes' });
    expect(save).toBeDisabled();

    const phone = screen.getAllByLabelText(/^Phone/)[0];
    await user.clear(phone);
    await user.type(phone, '+1 555 777 8888');
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    expect(await screen.findByText('Patient details page')).toBeInTheDocument();
    expect(db.patients.find((item) => item.id === 'PT-1001').phone).toBe('+1 555 777 8888');
  });

  it('shows a not-found state for an unknown patient', async () => {
    renderWithProviders(<EditPatientPage />, {
      route: '/patients/PT-9999/edit',
      path: '/patients/:id/edit',
    });

    expect(await screen.findByText('Patient not found')).toBeInTheDocument();
  });
});
