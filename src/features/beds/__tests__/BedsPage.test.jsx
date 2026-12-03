import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { ROLES } from '@/constants/roles';
import { BED_STATUS } from '@/constants/status';
import { db } from '@/mocks/db';
import BedsPage from '../pages/BedsPage';

const firstBedWith = (status) => db.beds.find((bed) => bed.status === status);
const tileName = (bed, statusLabel) => new RegExp(`^Bed ${bed.number}, ${statusLabel}`);
const toastTitles = (store) => store.getState().notifications.toasts.map((toast) => toast.title);

describe('BedsPage', () => {
  it('renders bed totals, ward occupancy and the bed map', async () => {
    const occupied = firstBedWith(BED_STATUS.OCCUPIED);
    renderWithProviders(<BedsPage />);

    expect(screen.getByRole('heading', { name: 'Bed Management', level: 1 })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: tileName(occupied, 'Occupied') }),
    ).toHaveTextContent(occupied.patientName);
    expect(await screen.findByText(String(db.beds.length))).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Occupancy by ward' })).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar', { name: /occupancy/i }).length).toBeGreaterThan(0);
  });

  it('marks a bed as cleaned from the bed panel', async () => {
    const bed = firstBedWith(BED_STATUS.CLEANING);
    const { user, store } = renderWithProviders(<BedsPage />);

    await user.click(await screen.findByRole('button', { name: tileName(bed, 'Cleaning') }));
    const panel = await screen.findByRole('dialog', { name: `Bed ${bed.number}` });
    await user.click(within(panel).getByRole('button', { name: /mark as cleaned/i }));

    await waitFor(() =>
      expect(toastTitles(store)).toContain(`Bed ${bed.number} marked as available`),
    );
    expect(bed.status).toBe(BED_STATUS.AVAILABLE);
    expect(
      await screen.findByRole('button', { name: tileName(bed, 'Available') }),
    ).toBeInTheDocument();
  });

  it('filters the map by status', async () => {
    const { user } = renderWithProviders(<BedsPage />);
    const maintenance = db.beds.filter((bed) => bed.status === BED_STATUS.MAINTENANCE);

    await screen.findByRole('button', {
      name: tileName(firstBedWith(BED_STATUS.OCCUPIED), 'Occupied'),
    });
    await user.selectOptions(screen.getByLabelText('Bed status'), BED_STATUS.MAINTENANCE);

    await waitFor(() =>
      expect(
        screen.queryByRole('button', {
          name: tileName(firstBedWith(BED_STATUS.OCCUPIED), 'Occupied'),
        }),
      ).toBeNull(),
    );
    expect(screen.getAllByRole('button', { name: /, Maintenance,/ })).toHaveLength(
      maintenance.length,
    );
  });

  it('validates the assign-patient form for an available bed', async () => {
    const bed = firstBedWith(BED_STATUS.AVAILABLE);
    const { user } = renderWithProviders(<BedsPage />);

    await user.click(await screen.findByRole('button', { name: tileName(bed, 'Available') }));
    const panel = await screen.findByRole('dialog', { name: `Bed ${bed.number}` });
    await user.click(within(panel).getByRole('button', { name: /assign patient/i }));

    const dialog = await screen.findByRole('dialog', { name: `Assign patient to ${bed.number}` });
    await user.click(await within(dialog).findByRole('button', { name: /assign patient/i }));
    expect(await within(dialog).findByText('Patient is required')).toBeInTheDocument();
    expect(within(dialog).getByText('Attending doctor is required')).toBeInTheDocument();
  });

  it('does not offer bed actions to read-only roles', async () => {
    const bed = firstBedWith(BED_STATUS.MAINTENANCE);
    const { user } = renderWithProviders(<BedsPage />, { role: ROLES.RECEPTIONIST });

    await user.click(await screen.findByRole('button', { name: tileName(bed, 'Maintenance') }));
    const panel = await screen.findByRole('dialog', { name: `Bed ${bed.number}` });
    expect(
      within(panel).queryByRole('button', { name: /return to service/i }),
    ).not.toBeInTheDocument();
  });
});
