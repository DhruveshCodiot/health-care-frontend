import { Download, Eye, Pencil, Trash2, Users } from 'lucide-react';
import { DataTable, StatusBadge } from '@/components/common';
import { formatAge, formatGender } from '../patientUtils';
import PatientIdentity from './PatientIdentity';

const COLUMNS = [
  {
    key: 'id',
    header: 'Patient ID',
    sortable: true,
    width: 110,
    render: (row) => <span className="mono">{row.id}</span>,
  },
  {
    key: 'name',
    header: 'Name',
    sortable: true,
    primary: true,
    render: (row) => <PatientIdentity name={row.name} secondary={row.email} />,
  },
  { key: 'age', header: 'Age', sortable: true, width: 80, render: (row) => formatAge(row.age) },
  {
    key: 'gender',
    header: 'Gender',
    sortable: true,
    hideOnMobile: true,
    render: (row) => formatGender(row.gender),
  },
  { key: 'phone', header: 'Phone', render: (row) => <span className="mono">{row.phone}</span> },
  { key: 'doctorName', header: 'Doctor', sortable: true },
  { key: 'departmentName', header: 'Department', sortable: true, hideOnMobile: true },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row) => <StatusBadge status={row.status} />,
  },
];

/**
 * Server-driven patients table (sorting, pagination, selection, bulk + row actions).
 * The parent owns query state and data fetching.
 */
const PatientsTable = ({
  patients,
  meta,
  loading,
  error,
  onRetry,
  query,
  toolbar,
  selectedIds,
  onSelectionChange,
  canEdit,
  canDelete,
  onRowClick,
  onView,
  onEdit,
  onDelete,
  onBulkExport,
  onBulkDelete,
  emptyState,
}) => {
  const bulkActions = [
    {
      key: 'export',
      label: 'Export selected',
      icon: Download,
      onClick: (_, rows) => onBulkExport(rows),
    },
    ...(canDelete
      ? [
          {
            key: 'delete',
            label: 'Delete selected',
            icon: Trash2,
            variant: 'danger',
            onClick: (ids) => onBulkDelete(ids),
          },
        ]
      : []),
  ];

  const rowActions = (row) => [
    { key: 'view', label: 'View', icon: Eye, onClick: () => onView(row) },
    { key: 'edit', label: 'Edit', icon: Pencil, onClick: () => onEdit(row), hidden: !canEdit },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      danger: true,
      onClick: () => onDelete(row),
      hidden: !canDelete,
    },
  ];

  return (
    <DataTable
      caption="Patients"
      columns={COLUMNS}
      data={patients}
      loading={loading}
      error={error}
      onRetry={onRetry}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search name, ID, phone or email…',
      }}
      toolbar={toolbar}
      sort={query.sort}
      onSort={query.setSort}
      pagination={meta}
      onPageChange={query.setPage}
      onLimitChange={query.setLimit}
      selectable
      selectedIds={selectedIds}
      onSelectionChange={onSelectionChange}
      bulkActions={bulkActions}
      rowActions={rowActions}
      onRowClick={onRowClick}
      emptyState={{ icon: Users, ...emptyState }}
    />
  );
};

export default PatientsTable;
