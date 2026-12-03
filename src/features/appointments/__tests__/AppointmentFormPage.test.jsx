import { beforeEach, describe, expect, it } from 'vitest';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { db } from '@/mocks/db';
import { toInputDate } from '@/utils/formatDate';
import { fireEvent, renderWithProviders, screen, within } from '@/test/testUtils';
import { mockLookups } from '@/features/patients/__tests__/mockLookups';
import { toTimeInput } from '../appointmentUtils';
import AppointmentFormPage from '../pages/AppointmentFormPage';
import { PAIN_MAP_STYLE } from '@/components/appointment/painMap';

/** The classic map shows one figure at a time; the anatomy map shows front and back together. */
const CLASSIC_MAP = PAIN_MAP_STYLE === 'classic';
const showBack = async (user) => {
  if (CLASSIC_MAP) await user.click(screen.getByRole('radio', { name: /^Back/ }));
};

const detailsStub = { path: '/appointments/:id', element: <p>Appointment details page</p> };

const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return toInputDate(date);
};

const next = (user) => user.click(screen.getByRole('button', { name: 'Next' }));
const currentStep = (name) => screen.getByRole('button', { name, current: 'step' });

describe('AppointmentFormPage', () => {
  beforeEach(() => {
    mockLookups();
  });

  it('validates each step before moving on', async () => {
    const { user } = renderWithProviders(<AppointmentFormPage />, {
      route: '/appointments/new',
      path: '/appointments/new',
    });

    expect(currentStep(/Appointment/)).toBeInTheDocument();
    await next(user);

    expect(await screen.findByText('Patient is required')).toBeInTheDocument();
    expect(screen.getByText('Doctor is required')).toBeInTheDocument();
    expect(screen.getByText('Time is required')).toBeInTheDocument();
    // still on the first step
    expect(currentStep(/Appointment/)).toBeInTheDocument();
  });

  it('books an appointment for a pre-selected patient', async () => {
    const patient = db.patients.find((item) => item.id === 'PT-1003');
    const { user } = renderWithProviders(<AppointmentFormPage />, {
      route: `/appointments/new?patientId=${patient.id}`,
      path: '/appointments/new',
      extraRoutes: [detailsStub],
    });

    // Patient label and their assigned doctor are filled in automatically.
    expect(await screen.findByDisplayValue(patient.name)).toBeInTheDocument();
    await screen.findByRole('option', { name: patient.doctorName });
    expect(screen.getByLabelText(/^Doctor/)).toHaveValue(patient.doctorId);

    fireEvent.change(screen.getByLabelText(/^Date/), { target: { value: tomorrow() } });
    fireEvent.change(screen.getByLabelText(/^Start time/), { target: { value: '23:15' } });
    await next(user);

    // Step 2: body map. The figure follows the patient's recorded sex.
    const figure = patient.gender === 'female' ? 'Female' : 'Male';
    expect(screen.getByRole('radio', { name: figure })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Knee - Right' }));
    expect(screen.getByRole('checkbox', { name: 'Knee - Right' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    if (!CLASSIC_MAP) {
      // one selection, shown on both figures
      expect(screen.getByRole('checkbox', { name: 'Knee - Right (back)' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    }
    await showBack(user);
    await user.click(screen.getByRole('checkbox', { name: 'Lumbar' }));
    expect(screen.getByRole('button', { name: 'Remove Knee - Right' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Lumbar' })).toBeInTheDocument();
    await next(user);

    // Step 3: the reason for visit is required here.
    await next(user);
    expect(await screen.findByText('Reason for visit is required')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Reason for visit/), 'Annual physical');
    await user.click(screen.getByRole('radio', { name: 'Moderate' }));
    await user.type(screen.getByLabelText(/^Describe Your Pain/), 'Aching knee after long walks');
    await next(user);

    // Step 4: review, then book.
    expect(currentStep(/Review/)).toBeInTheDocument();
    const review = screen.getByRole('region', { name: 'Review' });
    expect(within(review).getByText('Knee - Right', { selector: 'li span' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Book Appointment' }));

    expect(await screen.findByText('Appointment details page')).toBeInTheDocument();
    expect(db.appointments[0]).toMatchObject({
      patientId: patient.id,
      patientName: patient.name,
      doctorId: patient.doctorId,
      reason: 'Annual physical',
      status: APPOINTMENT_STATUS.SCHEDULED,
      bodyGender: patient.gender,
      painSeverity: 'moderate',
      painDescription: 'Aching knee after long walks',
      painAreas: [
        { code: 'lumbar', name: 'Lumbar', view: 'back', side: 'center' },
        { code: 'right_knee', name: 'Knee - Right', view: 'front', side: 'right' },
      ],
    });
    // Walks all four steps: allow extra time when the whole suite runs in parallel.
  }, 20000);

  it('toggles a body area off when clicked again or removed from its chip', async () => {
    const patient = db.patients.find((item) => item.id === 'PT-1003');
    const { user } = renderWithProviders(<AppointmentFormPage />, {
      route: `/appointments/new?patientId=${patient.id}`,
      path: '/appointments/new',
    });
    await screen.findByDisplayValue(patient.name);
    await user.click(screen.getByRole('button', { name: /Pain location/ }));

    const chest = screen.getByRole('checkbox', { name: 'Chest' });
    await user.click(chest);
    await user.click(chest);
    expect(chest).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('checkbox', { name: 'Elbow - Left' }));
    await user.click(screen.getByRole('button', { name: 'Remove Elbow - Left' }));
    expect(screen.getByRole('checkbox', { name: 'Elbow - Left' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByText(/No areas selected yet/)).toBeInTheDocument();

    // keyboard: Space toggles the focused region
    screen.getByRole('checkbox', { name: 'Abdomen' }).focus();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: 'Abdomen' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    // switching the figure keeps the selection
    const other = patient.gender === 'female' ? 'Male' : 'Female';
    await user.click(screen.getByRole('radio', { name: other }));
    expect(screen.getByRole('checkbox', { name: 'Abdomen' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('searches and selects a patient in the combobox', async () => {
    const patient = db.patients[20];
    const { user } = renderWithProviders(<AppointmentFormPage />, {
      route: '/appointments/new',
      path: '/appointments/new',
    });

    await user.type(screen.getByRole('combobox', { name: /^Patient/ }), patient.id);
    await user.click(await screen.findByRole('option', { name: new RegExp(patient.id) }));

    expect(screen.getByRole('combobox', { name: /^Patient/ })).toHaveValue(patient.name);
  });

  it('reports a doctor double-booking from the API', async () => {
    const existing = db.appointments.find(
      (item) =>
        [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED].includes(item.status) &&
        new Date(item.date) > new Date(Date.now() + 2 * 60 * 60 * 1000),
    );
    const { user } = renderWithProviders(<AppointmentFormPage />, {
      route: `/appointments/new?patientId=${existing.patientId}`,
      path: '/appointments/new',
    });

    await screen.findByDisplayValue(existing.patientName);
    await screen.findByRole('option', { name: existing.doctorName });
    await user.selectOptions(screen.getByLabelText(/^Doctor/), existing.doctorId);
    fireEvent.change(screen.getByLabelText(/^Date/), {
      target: { value: toInputDate(existing.date) },
    });
    fireEvent.change(screen.getByLabelText(/^Start time/), {
      target: { value: toTimeInput(existing.date) },
    });
    await next(user);
    await next(user);
    await user.type(screen.getByLabelText(/^Reason for visit/), 'Overlapping visit');
    await next(user);
    await user.click(screen.getByRole('button', { name: 'Book Appointment' }));

    // The server rejects the slot; the form returns to the step that owns the time field.
    expect(await screen.findByText(/is already booked from/)).toBeVisible();
    expect(currentStep(/Appointment/)).toBeInTheDocument();
    expect(screen.getByText('Please correct the highlighted fields.')).toBeInTheDocument();
  });

  it('loads an existing appointment for editing', async () => {
    const appointment = db.appointments.find(
      (item) => item.status === APPOINTMENT_STATUS.CONFIRMED,
    );
    renderWithProviders(<AppointmentFormPage />, {
      route: `/appointments/${appointment.id}/edit`,
      path: '/appointments/:id/edit',
    });

    expect(await screen.findByDisplayValue(appointment.reason)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /^Patient/ })).toHaveValue(appointment.patientName);
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  });

  it('restores the recorded pain areas when editing', async () => {
    const appointment = db.appointments.find(
      (item) =>
        item.painAreas?.some((area) => area.code === 'lumbar') &&
        [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED].includes(item.status),
    );
    const { user } = renderWithProviders(<AppointmentFormPage />, {
      route: `/appointments/${appointment.id}/edit`,
      path: '/appointments/:id/edit',
    });
    await screen.findByDisplayValue(appointment.reason);
    await user.click(screen.getByRole('button', { name: /Pain location/ }));

    expect(screen.getByRole('button', { name: 'Remove Lumbar' })).toBeInTheDocument();
    await showBack(user);
    expect(screen.getByRole('checkbox', { name: 'Lumbar' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});
