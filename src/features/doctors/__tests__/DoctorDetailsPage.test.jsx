import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, within } from '@/test/testUtils';
import { ROUTES, buildPath } from '@/constants/routes';
import DoctorDetailsPage from '../pages/DoctorDetailsPage';

const renderDetails = (id = 'DR-102') =>
  renderWithProviders(<DoctorDetailsPage />, {
    route: buildPath(ROUTES.DOCTOR_DETAILS, { id }),
    path: ROUTES.DOCTOR_DETAILS,
  });

describe('DoctorDetailsPage', () => {
  it('shows the profile header and key statistics', async () => {
    renderDetails();

    expect(
      await screen.findByRole('heading', { level: 2, name: /^Dr\. Michael/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Today's appointments" })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Consultation fee' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Cardiology' })[0]).toHaveAttribute(
      'href',
      '/departments/DEP-02',
    );
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/doctors/DR-102/edit',
    );
  });

  it('shows the weekly schedule and appointments tabs', async () => {
    const { user } = renderDetails();
    await screen.findByRole('heading', { level: 2, name: /^Dr\. Michael/ });

    await user.click(screen.getByRole('tab', { name: 'Schedule' }));
    const grid = await screen.findByRole('table', { name: 'Weekly availability' });
    expect(within(grid).getAllByRole('row')).toHaveLength(8);
    expect(screen.getByText(/working days ·/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Appointments' }));
    const panel = screen.getByRole('tabpanel');
    expect(
      await within(panel).findByRole('columnheader', { name: /patient/i }),
    ).toBeInTheDocument();
    expect(await within(panel).findAllByRole('link', { name: /\d{4}/ })).not.toHaveLength(0);
  });

  it('shows a not-found state for an unknown doctor', async () => {
    renderDetails('DR-999');
    expect(await screen.findByText('Doctor not found')).toBeInTheDocument();
  });
});
