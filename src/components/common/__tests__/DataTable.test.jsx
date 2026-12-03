import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Trash2 } from 'lucide-react';
import DataTable from '../DataTable';

const columns = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'age', header: 'Age', sortable: true, align: 'right' },
];

const rows = Array.from({ length: 12 }, (_, index) => ({
  id: `P-${index + 1}`,
  name: `Patient ${String.fromCharCode(65 + index)}`,
  age: 20 + index,
}));

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row');

describe('DataTable', () => {
  it('renders headers and rows', () => {
    render(<DataTable columns={columns} data={rows.slice(0, 3)} />);
    expect(screen.getByRole('columnheader', { name: /name/i })).toBeInTheDocument();
    expect(screen.getByText('Patient A')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(3);
  });

  it('shows the empty state', () => {
    render(<DataTable columns={columns} data={[]} emptyState={{ title: 'No patients found' }} />);
    expect(screen.getByText('No patients found')).toBeInTheDocument();
  });

  it('shows the error state with retry', async () => {
    const onRetry = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={[]}
        error={{ message: 'Unable to load patients' }}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText('Unable to load patients')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows skeleton rows on initial load', () => {
    render(<DataTable columns={columns} data={[]} loading skeletonRows={4} />);
    expect(bodyRows()).toHaveLength(4);
  });

  it('calls onSort with toggled order (server mode)', async () => {
    const onSort = vi.fn();
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={rows}
        sort={{ field: null, order: 'asc' }}
        onSort={onSort}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /name/i }));
    expect(onSort).toHaveBeenLastCalledWith('name', 'asc');

    rerender(
      <DataTable
        columns={columns}
        data={rows}
        sort={{ field: 'name', order: 'asc' }}
        onSort={onSort}
      />,
    );
    expect(screen.getByRole('columnheader', { name: /name/i })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    await userEvent.click(screen.getByRole('button', { name: /name/i }));
    expect(onSort).toHaveBeenLastCalledWith('name', 'desc');
  });

  it('sorts, searches and paginates in client-side mode', async () => {
    render(<DataTable columns={columns} data={rows} clientSide pageSize={5} />);
    expect(bodyRows()).toHaveLength(5);
    expect(screen.getByText(/showing/i)).toHaveTextContent('Showing 1–5 of 12');

    await userEvent.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(bodyRows()).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: /^age/i }));
    await userEvent.click(screen.getByRole('button', { name: /^age/i }));
    expect(within(bodyRows()[0]).getByText('31')).toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), 'Patient C');
    expect(bodyRows()).toHaveLength(1);
  });

  it('supports selection with bulk actions', async () => {
    const onBulkDelete = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={rows.slice(0, 3)}
        selectable
        bulkActions={[{ key: 'delete', label: 'Delete', icon: Trash2, onClick: onBulkDelete }]}
      />,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: /select all/i }));
    expect(screen.getByRole('region', { name: /bulk actions/i })).toHaveTextContent('3 selected');
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onBulkDelete).toHaveBeenCalledWith(['P-1', 'P-2', 'P-3'], rows.slice(0, 3));
  });

  it('renders row actions', async () => {
    const onDelete = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={rows.slice(0, 1)}
        rowActions={(row) => [
          {
            key: 'delete',
            label: `Delete ${row.name}`,
            icon: Trash2,
            onClick: () => onDelete(row),
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete Patient A' }));
    expect(onDelete).toHaveBeenCalledWith(rows[0]);
  });
});
