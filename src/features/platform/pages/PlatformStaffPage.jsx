import { useMemo } from 'react';
import {
  CircleCheck,
  CirclePause,
  Pencil,
  Power,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  ErrorState,
  Select,
  StatCard,
  StatusBadge,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import { formatRelativeTime } from '@/utils/formatDate';
import PlatformStaffFormModal from '../components/PlatformStaffFormModal';
import { STATUS, STATUS_OPTIONS } from '../platformConstants';
import { usePlatformAccess, usePlatformStaff, useRoleOptions } from '../platformHooks';
import styles from '../components/Platform.module.css';

/** Headcount KPIs. */
const StaffStats = ({ stats, loading, error, onRetry }) => {
  if (error && !stats) return <ErrorState compact message={error.message} onRetry={onRetry} />;
  const value = (key) => (stats ? stats[key] : '—');
  return (
    <section className="grid grid-4" aria-label="Platform staff metrics">
      <StatCard
        title="Platform staff"
        value={value('total')}
        icon={UsersRound}
        tone="primary"
        loading={loading}
      />
      <StatCard
        title="Active"
        value={value('active')}
        icon={CircleCheck}
        tone="success"
        loading={loading}
        description="Can sign in"
      />
      <StatCard
        title="Inactive"
        value={value('inactive')}
        icon={CirclePause}
        tone="warning"
        loading={loading}
        description="Sign-in turned off"
      />
      <StatCard
        title="Roles"
        value={stats ? `${stats.activeRoles} / ${stats.roles}` : '—'}
        icon={ShieldCheck}
        tone="purple"
        loading={loading}
        description="Active / all roles"
      />
    </section>
  );
};

/** Platform console: the people who run it, their role and whether they can sign in. */
const PlatformStaffPage = () => {
  const { staff, meta, loading, error, reload, query, stats, form, statusChange, deletion } =
    usePlatformStaff();
  const { roles, loading: rolesLoading, filterOptions } = useRoleOptions();
  const { can, email: myEmail } = usePlatformAccess();

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'Name',
        sortable: true,
        primary: true,
        render: (member) => (
          <div className={styles.identity}>
            <Avatar name={member.name} src={member.imageUrl} size="sm" />
            <div className={styles.stacked}>
              <span className={styles.name}>
                {member.name}
                {member.email === myEmail && (
                  <Badge size="sm" variant="info">
                    You
                  </Badge>
                )}
                {member.owner && (
                  <Badge size="sm" variant="purple">
                    Owner
                  </Badge>
                )}
              </span>
              <span className={styles.meta}>{member.email}</span>
            </div>
          </div>
        ),
      },
      {
        key: 'roleName',
        header: 'Role',
        sortable: true,
        render: (member) => (
          <div className={styles.stacked}>
            <span className={styles.name}>
              <span>{member.roleName}</span>
              {member.extraPermissions?.length > 0 && (
                <Badge
                  size="sm"
                  variant="success"
                  title={`Extra: ${member.extraPermissions.join(', ')}`}
                >
                  +{member.extraPermissions.length} extra
                </Badge>
              )}
            </span>
            {member.roleStatus === STATUS.INACTIVE && (
              <span className={`${styles.meta} ${styles.warnText}`}>
                Role inactive - can&apos;t sign in
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'title',
        header: 'Job title',
        sortable: true,
        hideOnMobile: true,
        render: (member) => member.title || '—',
      },
      {
        key: 'lastActiveAt',
        header: 'Last active',
        sortable: true,
        hideOnMobile: true,
        render: (member) =>
          member.lastActiveAt ? formatRelativeTime(member.lastActiveAt) : 'Not signed in yet',
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (member) => <StatusBadge status={member.status} />,
      },
    ],
    [myEmail],
  );

  const rowActions = (member) => [
    {
      key: 'edit',
      label: `Edit ${member.name}`,
      icon: Pencil,
      hidden: !can(PP.STAFF_EDIT),
      onClick: () => form.openEdit(member),
    },
    {
      key: 'status',
      label:
        member.status === STATUS.ACTIVE ? `Deactivate ${member.name}` : `Activate ${member.name}`,
      icon: member.status === STATUS.ACTIVE ? Power : CircleCheck,
      danger: member.status === STATUS.ACTIVE,
      hidden: member.owner || member.email === myEmail || !can(PP.STAFF_STATUS),
      onClick: () => statusChange.open(member),
    },
    {
      key: 'delete',
      label: `Delete ${member.name}`,
      icon: Trash2,
      danger: true,
      hidden: member.owner || member.email === myEmail || !can(PP.STAFF_DELETE),
      onClick: () => deletion.open(member),
    },
  ];

  const statusTarget = statusChange.target;
  const deactivating = statusTarget?.status === STATUS.ACTIVE;

  return (
    <PageContainer
      title="Platform staff"
      subtitle="Everyone who works in the platform console, with their role and sign-in status"
      actions={
        can(PP.STAFF_CREATE) && (
          <Button icon={UserPlus} onClick={form.openCreate}>
            Add staff member
          </Button>
        )
      }
    >
      <StaffStats
        stats={stats.stats}
        loading={stats.loading}
        error={stats.error}
        onRetry={stats.reload}
      />

      <DataTable
        title="Team"
        caption="Platform staff"
        columns={columns}
        data={staff}
        loading={loading}
        error={error}
        onRetry={reload}
        search={{
          value: query.search,
          onChange: query.setSearch,
          placeholder: 'Search name, email, job title or role…',
        }}
        toolbar={
          <>
            <Select
              label="Filter by role"
              hideLabel
              value={query.filters.roleId}
              onChange={(event) => query.setFilter('roleId', event.target.value)}
              options={filterOptions}
              placeholder="All roles"
              containerClassName={styles.filter}
            />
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
        emptyState={{
          icon: UsersRound,
          title: query.hasActiveFilters ? 'No staff match your filters' : 'No platform staff yet',
          description: query.hasActiveFilters
            ? 'Try adjusting your search or filters.'
            : 'Add the people who run the platform and give each a role.',
        }}
      />

      <PlatformStaffFormModal form={form} roles={roles} rolesLoading={rolesLoading} />

      <ConfirmDialog
        open={statusChange.isOpen}
        title={
          deactivating ? `Deactivate ${statusTarget?.name}?` : `Activate ${statusTarget?.name}?`
        }
        message={
          deactivating
            ? "They are signed out and can't sign in to the platform console until activated again."
            : 'They can sign in to the platform console again with their role.'
        }
        confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
        variant={deactivating ? 'danger' : 'primary'}
        loading={statusChange.busy}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.close}
      />

      <ConfirmDialog
        open={deletion.isOpen}
        title={`Delete ${deletion.target?.name}?`}
        message="Their platform account is removed permanently. To pause access instead, deactivate them."
        confirmLabel="Delete staff member"
        variant="danger"
        loading={deletion.busy}
        onConfirm={deletion.confirm}
        onCancel={deletion.close}
      />
    </PageContainer>
  );
};

export default PlatformStaffPage;
