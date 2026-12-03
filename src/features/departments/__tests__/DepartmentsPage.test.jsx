import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { ROUTES } from '@/constants/routes';
import DepartmentsPage from '../pages/DepartmentsPage';

const renderPage = () =>
  renderWithProviders(<DepartmentsPage />, { route: ROUTES.DEPARTMENTS, path: ROUTES.DEPARTMENTS });

describe('DepartmentsPage', () => {
  it('renders department cards and hospital summary from the API', async () => {
    renderPage();

    const list = await screen.findByRole('list', { name: 'Departments' });
    const cards = within(list).getAllByRole('article');
    expect(cards).toHaveLength(10);

    const cardiology = within(list).getByRole('link', { name: 'Cardiology' }).closest('article');
    expect(cardiology).toHaveTextContent('Head of department');
    expect(
      within(cardiology).getByRole('progressbar', { name: 'Bed occupancy' }),
    ).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'Cardiology' })).toHaveAttribute(
      'href',
      '/departments/DEP-02',
    );

    // Radiology has no inpatient beds.
    const radiology = within(list).getByRole('link', { name: 'Radiology' }).closest('article');
    expect(radiology).toHaveTextContent(/no inpatient beds/i);

    const summary = screen.getByRole('region', { name: 'Hospital summary' });
    expect(within(summary).getByText('10')).toBeInTheDocument();
    expect(within(summary).getByText('276')).toBeInTheDocument(); // total seeded beds
  });

  it('filters departments by search', async () => {
    const { user } = renderPage();
    await screen.findByRole('list', { name: 'Departments' });

    await user.type(screen.getByRole('searchbox', { name: 'Search departments' }), 'neuro');

    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Departments' })).getAllByRole('article'),
      ).toHaveLength(1),
    );
    expect(screen.getByText('Showing 1 of 10 departments')).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: 'Search departments' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search departments' }), 'zzz');
    expect(await screen.findByText('No departments found')).toBeInTheDocument();
  });
});
