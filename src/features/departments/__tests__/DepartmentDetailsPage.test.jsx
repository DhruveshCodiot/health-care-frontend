import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, within } from '@/test/testUtils';
import { ROUTES, buildPath } from '@/constants/routes';
import DepartmentDetailsPage from '../pages/DepartmentDetailsPage';

const renderDetails = (id = 'DEP-02', tab) =>
  renderWithProviders(
    <DepartmentDetailsPage />,
    {
      route: `${buildPath(ROUTES.DEPARTMENT_DETAILS, { id })}${tab ? `?tab=${tab}` : ''}`,
      path: ROUTES.DEPARTMENT_DETAILS,
    },
    FORM_TEST_TIMEOUT,
  );

// userEvent-driven tests can exceed the 5s default when the whole suite runs in parallel.
const FORM_TEST_TIMEOUT = 20000;

describe('DepartmentDetailsPage', () => {
  it(
    'shows the department header and statistics',
    async () => {
      renderDetails();

      expect(
        await screen.findByRole('heading', { level: 2, name: 'Cardiology' }),
      ).toBeInTheDocument();
      const stats = screen.getByRole('region', { name: 'Department statistics' });
      expect(within(stats).getByRole('heading', { name: 'Doctors' })).toBeInTheDocument();
      expect(within(stats).getByRole('heading', { name: 'Bed occupancy' })).toBeInTheDocument();
      expect(await within(stats).findByText(/available now/)).toBeInTheDocument();
      expect(within(stats).getByText(/inpatients ·/)).toBeInTheDocument();
      expect(within(stats).getByText(/of 36 beds/)).toBeInTheDocument();

      // Doctors tab is the default and lists the department's physicians, head first.
      const doctors = await screen.findByRole('list', { name: 'Doctors' });
      const first = within(doctors).getAllByRole('article')[0];
      expect(first).toHaveTextContent('Head of department');
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'renders charts with legends on the statistics tab',
    async () => {
      const { user } = renderDetails();
      await screen.findByRole('heading', { level: 2, name: 'Cardiology' });

      await user.click(screen.getByRole('tab', { name: 'Statistics' }));

      expect(
        await screen.findByRole('heading', { name: 'Admissions & discharges' }),
      ).toBeInTheDocument();
      const panel = screen.getByRole('tabpanel');
      // Two-series area chart shows a legend; donuts list every slice.
      expect(within(panel).getAllByText('Admissions').length).toBeGreaterThan(0);
      expect(within(panel).getAllByText('Discharges').length).toBeGreaterThan(0);
      expect(
        within(panel).getByRole('heading', { name: 'Appointments by type' }),
      ).toBeInTheDocument();
      expect(within(panel).getAllByText('Occupied').length).toBeGreaterThan(0);
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'lists beds with a status breakdown',
    async () => {
      renderDetails('DEP-07', 'beds');

      expect(
        await screen.findByRole('heading', { name: 'Occupancy by status' }),
      ).toBeInTheDocument();
      const table = await screen.findByRole('table', { name: 'Intensive Care beds' });
      expect(within(table).getAllByRole('row').length).toBeGreaterThan(1);
      expect(screen.getByText(/24 beds in Intensive Care/)).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'explains when a department has no inpatient beds',
    async () => {
      renderDetails('DEP-09', 'beds');
      expect(await screen.findByText('No inpatient beds')).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'shows a not-found state for an unknown department',
    async () => {
      renderDetails('DEP-99');
      expect(await screen.findByText('Department not found')).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );
});
