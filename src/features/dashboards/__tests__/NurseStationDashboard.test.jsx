import { screen, within } from '@testing-library/react';
import { http } from 'msw';
import { ROUTES } from '@/constants/routes';
import { server } from '@/mocks/server';
import { apiUrl, fail } from '@/mocks/utils';
import { renderWithProviders } from '@/test/testUtils';
import NurseStationDashboardPage from '../pages/NurseStationDashboardPage';

const renderPage = (options) =>
  renderWithProviders(<NurseStationDashboardPage />, {
    route: ROUTES.DASHBOARD_NURSE_STATION,
    path: ROUTES.DASHBOARD_NURSE_STATION,
    ...options,
  });

describe('NurseStationDashboardPage', () => {
  it('renders ward KPIs, the acuity board and nursing widgets for the default ward', async () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Nurse Station' })).toBeInTheDocument();

    const metrics = await screen.findByRole('region', { name: 'Ward key metrics' });
    ['Patients on Ward', 'High Acuity', 'Meds Due Next Hour', 'Vitals Overdue'].forEach((title) =>
      expect(within(metrics).getByRole('heading', { name: title })).toBeInTheDocument(),
    );

    // Default ward is the first in the list.
    const wardSelect = screen.getByLabelText('Ward');
    expect(wardSelect).toHaveValue('icu');
    expect(screen.getByText(/^ICU ward ·/)).toBeInTheDocument();

    const beds = screen.getByRole('list', { name: 'ICU beds' });
    expect(within(beds).getAllByRole('listitem').length).toBeGreaterThan(0);

    [
      'Medication Administration',
      'Vitals Due',
      'Nurse Calls & Alerts',
      'Shift Checklist',
      'Handover Notes',
    ].forEach((title) => expect(screen.getByRole('heading', { name: title })).toBeInTheDocument());
    expect(
      screen.getByRole('table', { name: 'Medication administration schedule' }),
    ).toBeInTheDocument();
  });

  it('marks a medication as given optimistically', async () => {
    const { user, store } = renderPage();
    await screen.findByRole('table', { name: 'Medication administration schedule' });
    // The MAR lists overdue/due doses before given ones, so page 1 always has pending doses.

    const [button] = screen.getAllByRole('button', { name: /^Mark .+ given for / });
    const row = button.closest('tr');
    expect(within(row).queryByText('Given')).not.toBeInTheDocument();

    await user.click(button);

    expect(within(row).getByText('Given')).toBeInTheDocument();
    expect(within(row).getByText('by Alex Morgan')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /^Mark / })).not.toBeInTheDocument();
    expect(store.getState().notifications.toasts).toEqual([
      expect.objectContaining({ type: 'success', title: 'Medication recorded' }),
    ]);
  });

  it('switches ward from the ward selector', async () => {
    const { user } = renderPage();
    const wardSelect = await screen.findByLabelText('Ward');

    await user.selectOptions(wardSelect, 'cardiology');

    expect(await screen.findByRole('list', { name: 'Cardiology beds' })).toBeInTheDocument();
    expect(screen.getByText(/^Cardiology ward ·/)).toBeInTheDocument();
    expect(screen.getByLabelText('Ward')).toHaveValue('cardiology');
  });

  it('ticks a shift task and updates progress', async () => {
    const { user } = renderPage();
    const tasks = await screen.findByRole('list', { name: 'Shift tasks' });
    const handover = within(tasks).getByRole('checkbox', {
      name: 'Update patient whiteboard and handover sheet',
    });
    const progress = screen.getByRole('progressbar', { name: /complete$/ });
    const before = Number(progress.getAttribute('aria-label').split(' ')[0]);
    const wasChecked = handover.checked;

    await user.click(handover);

    expect(handover.checked).toBe(!wasChecked);
    expect(screen.getByRole('progressbar', { name: /complete$/ })).toHaveAttribute(
      'aria-label',
      expect.stringMatching(new RegExp(`^${wasChecked ? before - 1 : before + 1} of`)),
    );
  });

  it('shows an error for an unknown ward', async () => {
    renderPage({ route: `${ROUTES.DASHBOARD_NURSE_STATION}?ward=nowhere` });
    expect(
      await screen.findByRole('heading', { name: 'Unable to load the nurse station' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Unknown ward/)).toBeInTheDocument();
  });

  it('shows an error state with retry when the API fails', async () => {
    server.use(http.get(apiUrl('/dashboards/nurse-station'), () => fail(503, 'upstream down')));
    renderPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load the nurse station' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});
