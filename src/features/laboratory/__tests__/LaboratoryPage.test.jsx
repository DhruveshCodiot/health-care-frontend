import { describe, expect, it } from 'vitest';
import { renderWithProviders, screen, waitFor, within } from '@/test/testUtils';
import { LAB_STATUS } from '@/constants/status';
import { labOrders, labTests } from '@/mocks/data/laboratory';
import { RESULT_FLAG } from '../laboratoryConstants';
import LaboratoryPage from '../pages/LaboratoryPage';

const toastTitles = (store) => store.getState().notifications.toasts.map((toast) => toast.title);
const openOrders = () =>
  labOrders.filter((order) => [LAB_STATUS.PENDING, LAB_STATUS.PROCESSING].includes(order.status));

/** Narrow the orders table to a single order through the search box. */
const findOrderRow = async (user, order) => {
  await user.type(screen.getByRole('searchbox', { name: 'Search' }), order.id);
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
  return screen.getByText(order.id).closest('tr');
};

describe('LaboratoryPage', () => {
  it('renders the work-queue KPIs and the latest orders', async () => {
    const latest = labOrders[0];
    renderWithProviders(<LaboratoryPage />);

    expect(screen.getByRole('heading', { name: 'Laboratory', level: 1 })).toBeInTheDocument();
    const row = (await screen.findByText(latest.id)).closest('tr');
    expect(within(row).getByText(latest.testName)).toBeInTheDocument();
    for (const title of ['Pending', 'Processing', 'Completed Today', 'Critical']) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    }
  });

  it('cancels an open order after confirmation', async () => {
    const order = openOrders()[0];
    const { user, store } = renderWithProviders(<LaboratoryPage />);

    await screen.findByText(labOrders[0].id);
    const row = await findOrderRow(user, order);
    await user.click(within(row).getByRole('button', { name: 'Cancel order' }));

    const confirm = await screen.findByRole('alertdialog', { name: 'Cancel lab order?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel order' }));

    await waitFor(() => expect(toastTitles(store)).toContain('Lab order cancelled'));
    expect(order.status).toBe(LAB_STATUS.CANCELLED);
  });

  it('requires a value for every result parameter, then records the result', async () => {
    const order = openOrders()[0];
    const test = labTests.find((item) => item.id === order.testId);
    const { user, store } = renderWithProviders(<LaboratoryPage />);

    await screen.findByText(labOrders[0].id);
    const row = await findOrderRow(user, order);
    await user.click(within(row).getByRole('button', { name: 'Enter result' }));

    const dialog = await screen.findByRole('dialog', {
      name: new RegExp(`Enter result · ${test.name}`.replace(/[()]/g, '\\$&')),
    });
    const save = await within(dialog).findByRole('button', { name: /save result/i });
    await user.click(save);
    expect(
      await within(dialog).findByText(`${test.parameters[0].name} is required`),
    ).toBeInTheDocument();

    for (const parameter of test.parameters) {
      const midRange = (parameter.low + parameter.high) / 2;
      await user.type(
        within(dialog).getByLabelText(new RegExp(`^${parameter.name.replace(/[()]/g, '\\$&')}`)),
        String(midRange),
      );
    }
    await user.click(save);

    await waitFor(() => expect(toastTitles(store)).toContain('Lab result recorded successfully'));
    expect(order.status).toBe(LAB_STATUS.COMPLETED);
    expect(order.results.every((result) => result.flag === RESULT_FLAG.NORMAL)).toBe(true);
  });

  it('shows laboratory reports', async () => {
    const { user } = renderWithProviders(<LaboratoryPage />);

    await user.click(screen.getByRole('tab', { name: /reports/i }));
    expect(await screen.findByRole('heading', { name: 'Tests per day' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Orders by status' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Demand by category' })).toBeInTheDocument();
  });
});
