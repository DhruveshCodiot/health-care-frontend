import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { ROLES } from '@/constants/roles';
import { ROUTES } from '@/constants/routes';
import StaffPage from '../pages/StaffPage';

const renderPage = (options) =>
  renderWithProviders(<StaffPage />, { route: ROUTES.STAFF, path: ROUTES.STAFF, ...options });

/** Data rows only (skips the header row). */
const getDataRows = (table) => within(table).getAllByRole('row').slice(1);

const findLoadedTable = async () => {
  const table = await screen.findByRole('table', { name: 'Staff directory' });
  await waitFor(() =>
    expect(within(table).getAllByRole('row', { name: /ST-\d+/ }).length).toBeGreaterThan(0),
  );
  return table;
};

// userEvent-driven tests can exceed the 5s default when the whole suite runs in parallel.
const FORM_TEST_TIMEOUT = 20000;

describe('StaffPage', () => {
  it(
    'renders the staff table and summary from the API',
    async () => {
      renderPage();

      const table = await findLoadedTable();
      expect(getDataRows(table)).toHaveLength(10);
      expect(within(table).getByRole('columnheader', { name: /shift/i })).toBeInTheDocument();
      expect(screen.getByText(/Showing/)).toHaveTextContent('of 64');

      const summary = screen.getByRole('region', { name: 'Staff summary' });
      expect(await within(summary).findByText('64')).toBeInTheDocument();
      expect(within(summary).getByText(/shift ·/)).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'filters by role on the server',
    async () => {
      const { user } = renderPage();
      await findLoadedTable();

      await user.selectOptions(screen.getByLabelText('Filter by role'), 'Pharmacist');

      await waitFor(() => {
        const rows = getDataRows(screen.getByRole('table', { name: 'Staff directory' }));
        expect(rows.length).toBeGreaterThan(0);
        rows.forEach((row) => expect(row).toHaveTextContent('Pharmacist'));
      });
      expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'validates the add staff form',
    async () => {
      const { user } = renderPage();
      await findLoadedTable();

      await user.click(screen.getByRole('button', { name: 'Add Staff' }));
      const dialog = await screen.findByRole('dialog', { name: 'Add staff member' });
      await user.click(within(dialog).getByRole('button', { name: 'Add staff member' }));

      expect(await within(dialog).findByText('First name is required')).toBeInTheDocument();
      expect(within(dialog).getByText('Role is required')).toBeInTheDocument();
      expect(within(dialog).getByText('Department is required')).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'adds a staff member',
    async () => {
      const { user, store } = renderPage();
      await findLoadedTable();

      await user.click(screen.getByRole('button', { name: 'Add Staff' }));
      const dialog = await screen.findByRole('dialog', { name: 'Add staff member' });
      await user.type(within(dialog).getByLabelText(/first name/i), 'Nora');
      await user.type(within(dialog).getByLabelText(/last name/i), 'Quinn');
      await user.type(within(dialog).getByLabelText(/^email/i), 'nora.quinn@medicare.example.com');
      await user.type(within(dialog).getByLabelText(/^phone/i), '+1 555 444 1212');
      await user.selectOptions(within(dialog).getByLabelText(/^role/i), 'Nurse');
      const department = within(dialog).getByLabelText(/^department/i);
      await waitFor(() => expect(department).not.toBeDisabled());
      await user.selectOptions(department, 'Pediatrics');
      await user.click(within(dialog).getByRole('button', { name: 'Add staff member' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(store.getState().notifications.toasts.at(-1).title).toBe(
        'Staff member created successfully',
      );

      await user.type(screen.getByRole('searchbox'), 'Nora Quinn');
      expect(await screen.findByRole('row', { name: /Nora Quinn/ })).toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'deletes a staff member after confirmation',
    async () => {
      const { user, store } = renderPage();
      const table = await findLoadedTable();
      const firstRow = getDataRows(table)[0];
      const id = within(firstRow).getByText(/^ST-\d+$/).textContent;
      const name = within(firstRow)
        .getByRole('button', { name: /^Delete / })
        .getAttribute('aria-label')
        .replace('Delete ', '');

      await user.click(within(firstRow).getByRole('button', { name: `Delete ${name}` }));
      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByText(`Delete ${name}?`)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => expect(screen.queryByText(id)).not.toBeInTheDocument());
      expect(store.getState().notifications.toasts.at(-1).title).toBe(
        'Staff member deleted successfully',
      );
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'exports the filtered directory to CSV',
    async () => {
      // jsdom has no object URLs; stub them and the download click for this test only.
      const original = {
        createObjectURL: URL.createObjectURL,
        revokeObjectURL: URL.revokeObjectURL,
      };
      const createObjectURL = vi.fn(() => 'blob:staff');
      URL.createObjectURL = createObjectURL;
      URL.revokeObjectURL = vi.fn();
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      const { user, store } = renderPage();
      await findLoadedTable();
      await user.click(screen.getByRole('button', { name: 'Export CSV' }));

      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
      expect(store.getState().notifications.toasts.at(-1).message).toMatch(
        /staff records exported/,
      );

      click.mockRestore();
      Object.assign(URL, original);
    },
    FORM_TEST_TIMEOUT,
  );

  it(
    'hides write actions without staff.write permission',
    async () => {
      renderPage({ role: ROLES.ACCOUNTANT });
      // The route itself is permission-gated; this checks the page never offers write controls.
      await screen.findByRole('table', { name: 'Staff directory' });
      expect(screen.queryByRole('button', { name: 'Add Staff' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Delete / })).not.toBeInTheDocument();
    },
    FORM_TEST_TIMEOUT,
  );
});
