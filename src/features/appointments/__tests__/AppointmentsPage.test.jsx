import { beforeEach, describe, expect, it } from 'vitest';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { db } from '@/mocks/db';
import { sortBy } from '@/utils/helpers';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { mockLookups } from '@/features/patients/__tests__/mockLookups';
import { formatMonthTitle } from '../calendarFormat';
import AppointmentsPage from '../pages/AppointmentsPage';

const newest = (items) => sortBy(items, 'date', 'desc')[0];
const rowFor = (id) => screen.getByText(id).closest('tr');

describe('AppointmentsPage', () => {
  beforeEach(() => {
    mockLookups();
  });

  it('lists appointments from the API, latest first', async () => {
    renderWithProviders(<AppointmentsPage />, { route: '/appointments' });
    const appointment = newest(db.appointments);

    expect(await screen.findByText(appointment.id)).toBeInTheDocument();
    const row = rowFor(appointment.id);
    expect(within(row).getAllByText(appointment.patientName).length).toBeGreaterThan(0);
    expect(within(row).getByText(appointment.doctorName)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /list/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('filters by status', async () => {
    const { user } = renderWithProviders(<AppointmentsPage />, { route: '/appointments' });
    const cancelled = db.appointments.filter(
      (item) => item.status === APPOINTMENT_STATUS.CANCELLED,
    );
    const firstActive = newest(
      db.appointments.filter((item) => item.status !== APPOINTMENT_STATUS.CANCELLED),
    );

    await screen.findByText(newest(db.appointments).id);
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Status' }),
      APPOINTMENT_STATUS.CANCELLED,
    );

    expect(await screen.findByText(newest(cancelled).id)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(firstActive.id)).not.toBeInTheDocument());
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(Math.min(cancelled.length, 10));
    rows.forEach((row) => expect(within(row).getByText('Cancelled')).toBeInTheDocument());
  });

  it('cancels an appointment from the list after confirmation', async () => {
    const { user } = renderWithProviders(<AppointmentsPage />, { route: '/appointments' });
    const target = newest(
      db.appointments.filter((item) =>
        [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED].includes(item.status),
      ),
    );

    await screen.findByText(newest(db.appointments).id);
    await user.type(screen.getByRole('searchbox', { name: 'Search patient' }), target.id);
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));

    await user.click(within(rowFor(target.id)).getByRole('button', { name: 'Cancel appointment' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Cancel Appointment?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel Appointment' }));

    await waitFor(() =>
      expect(within(rowFor(target.id)).getByText('Cancelled')).toBeInTheDocument(),
    );
    expect(db.appointments.find((item) => item.id === target.id).status).toBe(
      APPOINTMENT_STATUS.CANCELLED,
    );
  });

  it('switches to the month calendar view', async () => {
    const { user } = renderWithProviders(<AppointmentsPage />, { route: '/appointments' });

    await user.click(screen.getByRole('tab', { name: /calendar/i }));

    expect(
      await screen.findByRole('heading', { name: formatMonthTitle(new Date()) }),
    ).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /appointments for/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/appointment\(s\) this view/)).toBeInTheDocument());
    expect(screen.queryByLabelText('Date')).not.toBeInTheDocument();
  });
});
