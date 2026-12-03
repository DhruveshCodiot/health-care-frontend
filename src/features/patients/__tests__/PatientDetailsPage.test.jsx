import { describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { renderWithProviders, screen, within } from '@/test/testUtils';
import PatientDetailsPage from '../pages/PatientDetailsPage';

const patient = db.patients.find((item) => item.id === 'PT-1002');

describe('PatientDetailsPage', () => {
  it('shows the profile header and overview', async () => {
    renderWithProviders(<PatientDetailsPage />, {
      route: '/patients/PT-1002',
      path: '/patients/:id',
    });

    expect(
      await screen.findByRole('heading', { name: patient.name, level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /overview/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Personal information' })).toBeInTheDocument();
  });

  it('loads tab content from patient sub-resources', async () => {
    const { user } = renderWithProviders(<PatientDetailsPage />, {
      route: '/patients/PT-1002',
      path: '/patients/:id',
    });
    const appointments = db.appointments.filter((item) => item.patientId === patient.id);

    await screen.findByRole('heading', { name: patient.name, level: 2 });

    await user.click(screen.getByRole('tab', { name: /medical history/i }));
    expect(await screen.findByRole('heading', { name: 'Clinical timeline' })).toBeInTheDocument();
    expect(screen.getByText('Latest vitals')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /appointments/i }));
    const panel = screen.getByRole('tabpanel');
    if (appointments.length > 0) {
      expect(await within(panel).findAllByText(appointments[0].doctorName)).not.toHaveLength(0);
    } else {
      expect(await within(panel).findByText('No appointments scheduled')).toBeInTheDocument();
    }

    await user.click(screen.getByRole('tab', { name: /billing/i }));
    expect(await screen.findByText('Total billed')).toBeInTheDocument();
  });

  it('shows a not-found state for an unknown patient', async () => {
    renderWithProviders(<PatientDetailsPage />, {
      route: '/patients/PT-0000',
      path: '/patients/:id',
    });

    expect(await screen.findByText('Patient not found')).toBeInTheDocument();
  });
});
