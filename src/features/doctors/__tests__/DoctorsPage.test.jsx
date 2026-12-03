import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { ROLES } from '@/constants/roles';
import { ROUTES } from '@/constants/routes';
import DoctorsPage from '../pages/DoctorsPage';

const renderPage = (options) =>
  renderWithProviders(<DoctorsPage />, { route: ROUTES.DOCTORS, path: ROUTES.DOCTORS, ...options });

// userEvent-driven tests can exceed the 5s default when the whole suite runs in parallel.
const FORM_TEST_TIMEOUT = 20000;

describe('DoctorsPage', () => {
  it(
    'renders doctor cards from the API',
    async () => {
      renderPage();

      const list = await screen.findByRole('list', { name: 'Doctors' });
      const cards = within(list).getAllByRole('article');
      expect(cards).toHaveLength(12);

      const firstCard = cards[0];
      expect(within(firstCard).getByRole('link', { name: 'Dr. Sarah Smith' })).toHaveAttribute(
        'href',
        '/doctors/DR-101',
      );
      expect(within(firstCard).getByText('Emergency')).toBeInTheDocument();
      expect(within(firstCard).getByText(/^\d+ appts$/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /add doctor/i })).toHaveAttribute(
        'href',
        ROUTES.DOCTOR_NEW,
      );
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'filters by search term',
    async () => {
      const { user } = renderPage();
      await screen.findByRole('list', { name: 'Doctors' });

      await user.type(screen.getByRole('searchbox', { name: 'Search doctors' }), 'Michael');

      await waitFor(() => {
        const cards = within(screen.getByRole('list', { name: 'Doctors' })).getAllByRole('article');
        expect(cards).toHaveLength(1);
      });
      expect(screen.getByRole('link', { name: /Dr\. Michael/ })).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'switches to the table view',
    async () => {
      const { user } = renderPage();
      await screen.findByRole('list', { name: 'Doctors' });

      await user.click(screen.getByRole('button', { name: 'Table view' }));

      const table = await screen.findByRole('table');
      expect(
        within(table).getByRole('columnheader', { name: /specialization/i }),
      ).toBeInTheDocument();
      expect(within(table).getByRole('link', { name: 'Dr. Sarah Smith' })).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'hides write actions from read-only roles',
    async () => {
      renderPage({ role: ROLES.RECEPTIONIST });
      await screen.findByRole('list', { name: 'Doctors' });

      expect(screen.queryByRole('link', { name: /add doctor/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /actions for/i })).not.toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'deletes a doctor after confirmation',
    async () => {
      const { user, store } = renderPage();
      const list = await screen.findByRole('list', { name: 'Doctors' });
      // DR-110 is not a department head, so the API allows deleting it.
      const link = within(list)
        .getAllByRole('link')
        .find((anchor) => anchor.getAttribute('href') === '/doctors/DR-110');
      const doctorName = link.textContent;

      await user.click(
        within(link.closest('article')).getByRole('button', { name: /actions for/i }),
      );
      await user.click(screen.getByRole('menuitem', { name: 'Delete doctor' }));

      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByText(`Delete ${doctorName}?`)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() =>
        expect(screen.queryByRole('link', { name: doctorName })).not.toBeInTheDocument(),
      );
      expect(store.getState().notifications.toasts.at(-1)).toMatchObject({
        type: 'success',
        title: 'Doctor deleted successfully',
      });
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'blocks deleting a department head with a clear error',
    async () => {
      const { user, store } = renderPage();
      const list = await screen.findByRole('list', { name: 'Doctors' });
      const card = within(list).getByRole('link', { name: 'Dr. Sarah Smith' }).closest('article');

      await user.click(within(card).getByRole('button', { name: /actions for/i }));
      await user.click(screen.getByRole('menuitem', { name: 'Delete doctor' }));
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      );

      await waitFor(() =>
        expect(store.getState().notifications.toasts.at(-1)).toMatchObject({
          type: 'error',
          title: 'Unable to delete doctor',
          message: expect.stringMatching(/head of Emergency/),
        }),
      );
      expect(screen.getByRole('link', { name: 'Dr. Sarah Smith' })).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );
});
