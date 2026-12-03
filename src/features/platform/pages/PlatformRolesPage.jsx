import { useMemo } from 'react';
import { Eye, Lock, Pencil, Plus, Power, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { Badge, Button, ConfirmDialog, DataTable, Select, StatusBadge } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PLATFORM_MODULES, PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { formatDate } from '@/utils/formatDate';
import { STATUS, STATUS_OPTIONS } from '../platformConstants';
import { accessLevel, permissionCount, summarizePermissions } from '../platformHelpers';
import { usePlatformAccess, useRoleDirectory } from '../platformHooks';
import styles from '../components/Platform.module.css';

const LEVEL_VARIANT = { 'Full access': 'purple', 'Read only': 'info', Custom: 'primary' };

/** Platform console: roles and what each can do in every platform module. */
const PlatformRolesPage = () => {
  const { roles, meta, loading, error, reload, query, statusChange, deletion } = useRoleDirectory();
  const { can } = usePlatformAccess();
  const navigate = useNavigate();
  const openRole = (role) => navigate(buildPath(ROUTES.PLATFORM_ROLE_DETAILS, { id: role.id }));

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Role',
        sortable: true,
        primary: true,
        render: (role) => (
          <div className={styles.stacked}>
            <span className={styles.name}>
              {role.name}
              {role.system && (
                <Badge size="sm" variant="neutral">
                  <Lock size={10} aria-hidden="true" /> Built in
                </Badge>
              )}
            </span>
            <span className={styles.meta}>{role.description || role.id}</span>
          </div>
        ),
      },
      {
        key: 'permissions',
        header: 'Access',
        render: (role) => {
          const level = accessLevel(role.permissions);
          return (
            <div className={styles.stacked}>
              <span>
                <Badge size="sm" variant={LEVEL_VARIANT[level]}>
                  {level}
                </Badge>
              </span>
              <span
                className={styles.meta}
                title={summarizePermissions(role.permissions)
                  .map((module) => module.label)
                  .join(', ')}
              >
                {permissionCount(role.permissions)} permissions ·{' '}
                {summarizePermissions(role.permissions).length} of {PLATFORM_MODULES.length} modules
              </span>
            </div>
          );
        },
      },
      {
        key: 'staffCount',
        header: 'Staff',
        align: 'right',
        hideOnMobile: true,
        render: (role) => <span title={`${role.activeStaffCount} active`}>{role.staffCount}</span>,
      },
      {
        key: 'updatedAt',
        header: 'Updated',
        sortable: true,
        hideOnMobile: true,
        render: (role) => formatDate(role.updatedAt),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (role) => <StatusBadge status={role.status} />,
      },
    ],
    [],
  );

  const rowActions = (role) => [
    {
      key: 'open',
      label: can(PP.ROLES_EDIT) && !role.system ? `Edit ${role.name}` : `View ${role.name}`,
      icon: can(PP.ROLES_EDIT) && !role.system ? Pencil : Eye,
      onClick: () => openRole(role),
    },
    {
      key: 'status',
      label: role.status === STATUS.ACTIVE ? `Deactivate ${role.name}` : `Activate ${role.name}`,
      icon: role.status === STATUS.ACTIVE ? Power : ShieldCheck,
      danger: role.status === STATUS.ACTIVE,
      hidden: role.system || !can(PP.ROLES_STATUS),
      onClick: () => statusChange.open(role),
    },
    {
      key: 'delete',
      label: `Delete ${role.name}`,
      icon: Trash2,
      danger: true,
      hidden: role.system || !can(PP.ROLES_DELETE),
      onClick: () => deletion.open(role),
    },
  ];

  const statusTarget = statusChange.target;
  const deactivating = statusTarget?.status === STATUS.ACTIVE;
  const deleteTarget = deletion.target;

  return (
    <PageContainer
      title="Roles & permissions"
      subtitle="Platform roles decide what each staff member can view, create, edit, delete and switch on or off"
      actions={
        can(PP.ROLES_CREATE) && (
          <Button icon={Plus} to={ROUTES.PLATFORM_ROLE_NEW}>
            New role
          </Button>
        )
      }
    >
      <DataTable
        title="All roles"
        caption="Platform roles"
        columns={columns}
        data={roles}
        loading={loading}
        error={error}
        onRetry={reload}
        search={{
          value: query.search,
          onChange: query.setSearch,
          placeholder: 'Search roles…',
        }}
        toolbar={
          <>
            <Select
              label="Filter by status"
              hideLabel
              value={query.filters.status}
              onChange={(event) => query.setFilter('status', event.target.value)}
              options={STATUS_OPTIONS}
              placeholder="All statuses"
              containerClassName={styles.filter}
            />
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
        onRowClick={openRole}
        emptyState={{
          icon: ShieldCheck,
          title: query.hasActiveFilters ? 'No roles match your filters' : 'No roles yet',
          description: query.hasActiveFilters
            ? 'Try adjusting your search or filters.'
            : 'Create a role, then give it to platform staff.',
        }}
      />

      <ConfirmDialog
        open={statusChange.isOpen}
        title={
          deactivating ? `Deactivate ${statusTarget?.name}?` : `Activate ${statusTarget?.name}?`
        }
        message={
          deactivating
            ? `${statusTarget?.activeStaffCount ?? 0} active staff with this role won't be able to sign in until it is activated again. The role can't be given to new staff meanwhile.`
            : 'Staff with this role can sign in again, and it can be given to new staff.'
        }
        confirmLabel={deactivating ? 'Deactivate role' : 'Activate role'}
        variant={deactivating ? 'danger' : 'primary'}
        loading={statusChange.busy}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.close}
      />

      <ConfirmDialog
        open={deletion.isOpen}
        title={`Delete ${deleteTarget?.name}?`}
        message={
          deleteTarget?.staffCount
            ? `${deleteTarget.staffCount} staff ${deleteTarget.staffCount === 1 ? 'member has' : 'members have'} this role. Give them another role first.`
            : 'The role is removed permanently.'
        }
        confirmLabel="Delete role"
        variant="danger"
        loading={deletion.busy}
        onConfirm={deletion.confirm}
        onCancel={deletion.close}
      />
    </PageContainer>
  );
};

export default PlatformRolesPage;
