import { useMemo } from 'react';
import { Download, Pencil, RotateCcw, Trash2, UserPlus, UsersRound } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Select,
  StatusBadge,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { formatDate } from '@/utils/formatDate';
import { useDepartmentOptions } from '@/features/departments/departmentHooks';
import { useStaffDirectory } from '../staffHooks';
import { SHIFT_OPTIONS, STAFF_ROLE_OPTIONS, STAFF_STATUS_OPTIONS } from '../staffConstants';
import { getEmploymentLabel, getRoleLabel, getShiftHours, getShiftLabel } from '../staffHelpers';
import StaffFormModal from '../components/StaffFormModal';
import StaffStats from '../components/StaffStats';
import styles from './StaffPage.module.css';

const StaffPage = () => {
  const { options: departmentOptions, loading: departmentsLoading } = useDepartmentOptions();
  const {
    staff,
    meta,
    loading,
    error,
    reload,
    query,
    stats,
    canWrite,
    form,
    deletion,
    exportCsv,
    exporting,
  } = useStaffDirectory();

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Staff member',
        sortable: true,
        primary: true,
        render: (member) => (
          <div className={styles.person}>
            <Avatar name={member.name} size="sm" />
            <div className={styles.stacked}>
              <span className={styles.name}>{member.name}</span>
              <span className={styles.meta}>
                <span className="mono">{member.id}</span> · {member.email}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: 'role',
        header: 'Role',
        sortable: true,
        render: (member) => (
          <div className={styles.stacked}>
            <span>{getRoleLabel(member.role)}</span>
            {member.designation && <span className={styles.meta}>{member.designation}</span>}
          </div>
        ),
      },
      { key: 'departmentName', header: 'Department', sortable: true },
      {
        key: 'shift',
        header: 'Shift',
        sortable: true,
        render: (member) => (
          <div className={styles.stacked}>
            <span>{getShiftLabel(member.shift)}</span>
            <span className={styles.meta}>{getShiftHours(member.shift)}</span>
          </div>
        ),
      },
      { key: 'phone', header: 'Phone', hideOnMobile: true },
      {
        key: 'employmentType',
        header: 'Type',
        sortable: true,
        hideOnMobile: true,
        render: (member) => (
          <Badge variant="neutral" size="sm">
            {getEmploymentLabel(member.employmentType)}
          </Badge>
        ),
      },
      {
        key: 'joinedAt',
        header: 'Joined',
        sortable: true,
        hideOnMobile: true,
        render: (member) => formatDate(member.joinedAt),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (member) => <StatusBadge status={member.status} />,
      },
    ],
    [],
  );

  const rowActions = canWrite
    ? (member) => [
        {
          key: 'edit',
          label: `Edit ${member.name}`,
          icon: Pencil,
          onClick: () => form.openEdit(member),
        },
        {
          key: 'delete',
          label: `Delete ${member.name}`,
          icon: Trash2,
          danger: true,
          onClick: () => deletion.open(member),
        },
      ]
    : undefined;

  const filterSelect = (key, label, options, placeholder, extra = {}) => (
    <Select
      label={label}
      hideLabel
      value={query.filters[key]}
      onChange={(event) => query.setFilter(key, event.target.value)}
      options={options}
      placeholder={placeholder}
      containerClassName={styles.filter}
      {...extra}
    />
  );

  return (
    <PageContainer
      title="Staff"
      subtitle="Nursing, technical and support staff across all departments"
      actions={
        <>
          <Button variant="outline" icon={Download} onClick={exportCsv} loading={exporting}>
            Export CSV
          </Button>
          {canWrite && (
            <Button icon={UserPlus} onClick={form.openCreate}>
              Add Staff
            </Button>
          )}
        </>
      }
    >
      <StaffStats
        stats={stats.stats}
        currentShift={stats.currentShift}
        loading={stats.loading}
        error={stats.error}
        onRetry={stats.reload}
      />

      <DataTable
        title="Staff directory"
        caption="Staff directory"
        columns={columns}
        data={staff}
        loading={loading}
        error={error}
        onRetry={reload}
        search={{
          value: query.search,
          onChange: query.setSearch,
          placeholder: 'Search name, ID, email or phone…',
        }}
        toolbar={
          <>
            {filterSelect('role', 'Filter by role', STAFF_ROLE_OPTIONS, 'All roles')}
            {filterSelect(
              'departmentId',
              'Filter by department',
              departmentOptions,
              'All departments',
              {
                loading: departmentsLoading,
              },
            )}
            {filterSelect('shift', 'Filter by shift', SHIFT_OPTIONS, 'All shifts')}
            {filterSelect('status', 'Filter by status', STAFF_STATUS_OPTIONS, 'All statuses')}
            {query.hasActiveFilters && (
              <Button variant="ghost" icon={RotateCcw} onClick={query.resetFilters}>
                Reset
              </Button>
            )}
          </>
        }
        sort={query.sort}
        onSort={query.setSort}
        pagination={meta}
        onPageChange={query.setPage}
        onLimitChange={query.setLimit}
        rowActions={rowActions}
        emptyState={{
          icon: UsersRound,
          title: query.hasActiveFilters ? 'No staff match your filters' : 'No staff members yet',
          description: query.hasActiveFilters
            ? 'Try adjusting your search or filters.'
            : 'Add nurses, technicians and support staff to build the directory.',
          action: query.hasActiveFilters ? (
            <Button variant="outline" onClick={query.resetFilters}>
              Clear filters
            </Button>
          ) : canWrite ? (
            <Button icon={UserPlus} onClick={form.openCreate}>
              Add Staff
            </Button>
          ) : null,
        }}
      />

      <StaffFormModal
        form={form}
        departmentOptions={departmentOptions}
        departmentsLoading={departmentsLoading}
      />

      <ConfirmDialog
        open={deletion.isOpen}
        title={MESSAGES.CONFIRM_DELETE_TITLE(deletion.target?.name ?? 'staff member')}
        message={`${MESSAGES.CONFIRM_DELETE_MESSAGE} Their shift assignments will be removed.`}
        loading={deletion.deleting}
        onConfirm={deletion.confirm}
        onCancel={deletion.close}
      />
    </PageContainer>
  );
};

export default StaffPage;
