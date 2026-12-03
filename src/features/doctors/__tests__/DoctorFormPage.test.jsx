import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor } from '@/test/testUtils';
import { ROUTES } from '@/constants/routes';
import DoctorFormPage from '../pages/DoctorFormPage';

const DetailsStub = () => <p>Doctor details page</p>;

const renderNew = () =>
  renderWithProviders(
    <DoctorFormPage />,
    {
      route: ROUTES.DOCTOR_NEW,
      path: ROUTES.DOCTOR_NEW,
      extraRoutes: [{ path: ROUTES.DOCTOR_DETAILS, element: <DetailsStub /> }],
    },
    FORM_TEST_TIMEOUT,
  );

// userEvent-driven tests can exceed the 5s default when the whole suite runs in parallel.
const FORM_TEST_TIMEOUT = 20000;

describe('DoctorFormPage', () => {
  it(
    'shows validation errors when submitting an empty form',
    async () => {
      const { user } = renderNew();

      await user.click(screen.getByRole('button', { name: 'Create doctor' }));

      expect(await screen.findByText('First name is required')).toBeInTheDocument();
      expect(screen.getByText('Last name is required')).toBeInTheDocument();
      expect(screen.getByText('Email is required')).toBeInTheDocument();
      expect(screen.getByText('Department is required')).toBeInTheDocument();
      expect(screen.getByText('Specialization is required')).toBeInTheDocument();
      expect(screen.getByLabelText(/first name/i)).toHaveAttribute('aria-invalid', 'true');
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'requires at least one working day and valid hours',
    async () => {
      const { user } = renderNew();

      // Weekdays are pre-selected; break Monday's hours and clear every other day.
      const monday = screen.getByLabelText('Monday end time');
      await user.clear(monday);
      await user.type(monday, '08:00');
      await user.click(screen.getByRole('button', { name: 'Create doctor' }));
      expect(await screen.findByText('End time must be after start time')).toBeInTheDocument();

      for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
        await user.click(screen.getByRole('checkbox', { name: day }));
      }
      await user.click(screen.getByRole('button', { name: 'Create doctor' }));
      expect(await screen.findByText('Select at least one working day')).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'creates a doctor and opens the profile',
    async () => {
      const { user, store } = renderNew();

      await user.type(screen.getByLabelText(/first name/i), 'Leah');
      await user.type(screen.getByLabelText(/last name/i), 'Okafor');
      await user.type(screen.getByLabelText(/^email/i), 'leah.okafor@medicare.example.com');
      await user.type(screen.getByLabelText(/^phone/i), '+1 555 222 3333');
      await user.click(screen.getByRole('radio', { name: 'Female' }));
      const department = screen.getByLabelText(/^department/i);
      await waitFor(() => expect(department).not.toBeDisabled());
      await user.selectOptions(department, 'Cardiology');
      await user.selectOptions(screen.getByLabelText(/^specialization/i), 'Cardiology');
      await user.type(screen.getByLabelText(/qualification/i), 'MD, FACC');
      await user.type(screen.getByLabelText(/experience/i), '9');
      await user.type(screen.getByLabelText(/consultation fee/i), '180');

      await user.click(screen.getByRole('button', { name: 'Create doctor' }));

      expect(await screen.findByText('Doctor details page')).toBeInTheDocument();
      const created = store.getState().doctors.items[0];
      expect(created).toMatchObject({
        name: 'Dr. Leah Okafor',
        departmentName: 'Cardiology',
        experience: 9,
      });
      expect(created.schedule).toHaveLength(5);
      expect(store.getState().notifications.toasts.at(-1).title).toBe(
        'Doctor created successfully',
      );
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'maps API field errors back onto the form',
    async () => {
      const { user } = renderNew();

      await user.type(screen.getByLabelText(/first name/i), 'Duplicate');
      await user.type(screen.getByLabelText(/last name/i), 'Email');
      // Seeded doctor email -> API answers 422 with a field error.
      await user.type(screen.getByLabelText(/^email/i), 'sarah.smith@medicare.example.com');
      await user.type(screen.getByLabelText(/^phone/i), '+1 555 222 3333');
      await user.click(screen.getByRole('radio', { name: 'Male' }));
      const department = screen.getByLabelText(/^department/i);
      await waitFor(() => expect(department).not.toBeDisabled());
      await user.selectOptions(department, 'Neurology');
      await user.selectOptions(screen.getByLabelText(/^specialization/i), 'Neurology');
      await user.type(screen.getByLabelText(/qualification/i), 'MBBS');
      await user.type(screen.getByLabelText(/experience/i), '4');
      await user.type(screen.getByLabelText(/consultation fee/i), '120');

      await user.click(screen.getByRole('button', { name: 'Create doctor' }));

      expect(
        await screen.findByText('A doctor with this email already exists'),
      ).toBeInTheDocument();
      expect(screen.getByText('Please correct the highlighted fields.')).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );
});
