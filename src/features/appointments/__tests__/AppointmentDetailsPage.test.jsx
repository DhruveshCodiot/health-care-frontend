import { describe, expect, it } from 'vitest';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { ROLES } from '@/constants/roles';
import { db } from '@/mocks/db';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import AppointmentDetailsPage from '../pages/AppointmentDetailsPage';

const findByStatus = (status, skip = 0) =>
  db.appointments.filter((item) => item.status === status)[skip];
const renderDetails = (id, options = {}) =>
  renderWithProviders(<AppointmentDetailsPage />, {
    route: `/appointments/${id}`,
    path: '/appointments/:id',
    ...options,
  });

describe('AppointmentDetailsPage', () => {
  it('confirms a scheduled appointment', async () => {
    const appointment = findByStatus(APPOINTMENT_STATUS.SCHEDULED);
    const { user } = renderDetails(appointment.id);

    expect(await screen.findByText(appointment.reason)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(db.appointments.find((item) => item.id === appointment.id).status).toBe(
        APPOINTMENT_STATUS.CONFIRMED,
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0);
  });

  it('cancels only after confirmation', async () => {
    const appointment = findByStatus(APPOINTMENT_STATUS.SCHEDULED, 1);
    const { user } = renderDetails(appointment.id);

    await screen.findByText(appointment.reason);
    await user.click(screen.getByRole('button', { name: 'Cancel Appointment' }));

    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Keep Appointment' }));
    expect(db.appointments.find((item) => item.id === appointment.id).status).toBe(
      APPOINTMENT_STATUS.SCHEDULED,
    );

    await user.click(screen.getByRole('button', { name: 'Cancel Appointment' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Cancel Appointment',
      }),
    );

    await waitFor(() =>
      expect(db.appointments.find((item) => item.id === appointment.id).status).toBe(
        APPOINTMENT_STATUS.CANCELLED,
      ),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('offers no status actions for completed appointments', async () => {
    const appointment = findByStatus(APPOINTMENT_STATUS.COMPLETED);
    renderDetails(appointment.id);

    await screen.findByText(appointment.reason);
    expect(screen.queryByRole('button', { name: 'Mark Completed' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel Appointment' })).not.toBeInTheDocument();
  });

  it('hides status actions without write permission', async () => {
    const appointment = findByStatus(APPOINTMENT_STATUS.SCHEDULED, 2);
    renderDetails(appointment.id, { role: ROLES.ACCOUNTANT });

    expect(await screen.findByText(appointment.reason)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument();
  });

  it('shows a not-found state', async () => {
    renderDetails('AP-0001');
    expect(await screen.findByText('Appointment not found')).toBeInTheDocument();
  });
});
