import { useMemo } from 'react';
import { RotateCcw, UsersRound } from 'lucide-react';
import { Avatar, Badge, Button, DataTable, Select, StatusBadge } from '@/components/common';
import { formatRelativeTime } from '@/utils/formatDate';
import { TENANT_USER_STATUS_OPTIONS } from '../tenantConstants';
import { useTenantUsers } from '../tenantHooks';
import styles from './TenantDetails.module.css';

const ROLE_VARIANT = { owner: 'primary', clinic_manager: 'purple', doctor: 'info' };

/** "All clinics", or the names of the clinics the person can work at. */
const clinicAccess = (user, clinicNames) => {
  if (user.branchAccess?.mode !== 'selected') return 'All clinics';
  const names = (user.branchAccess.clinicIds ?? []).map((id) => clinicNames[id]).filter(Boolean);
  return names.length > 0
    ? names.join(', ')
    : `${user.branchAccess.clinicIds?.length ?? 0} clinics`;
};

/** Everyone with an account in the tenant (read-only): roles, clinics, status, last sign-in. */
const TenantUsers = ({ tenant, clinics = [] }) => {
  const { users, meta, loading, error, reload, query } = useTenantUsers(tenant.id);
  const clinicOptions = useMemo(
    () => clinics.map((clinic) => ({ value: clinic.id, label: clinic.name })),
    [clinics],
  );
  const clinicNames = useMemo(
    () => Object.fromEntries(clinics.map((clinic) => [clinic.id, clinic.name])),
    [clinics],
  );

  const columns = useMemo(
    () => [
      {
        key: 'name',
        header: 'User',
        sortable: true,
        primary: true,
        render: (user) => (
          <div className={styles.identity}>
            <Avatar name={user.name} src={user.imageUrl} size="sm" />
            <div className={styles.stacked}>
              <span className={styles.strong}>{user.name}</span>
              <span className={styles.meta}>{user.email}</span>
            </div>
          </div>
        ),
      },
      {
        key: 'roles',
        header: 'Roles',
        render: (user) => (
          <div className={styles.badges}>
            {(user.roles ?? []).map((role) => (
              <Badge key={role.id} variant={ROLE_VARIANT[role.code] ?? 'neutral'} size="sm">
                {role.name}
              </Badge>
            ))}
            {user.isOrgAdmin && (
              <Badge variant="warning" size="sm">
                Admin
              </Badge>
            )}
            {user.extraPermissions?.length > 0 && (
              <Badge variant="success" size="sm" title={user.extraPermissions.join(', ')}>
                +{user.extraPermissions.length} extra
              </Badge>
            )}
          </div>
        ),
      },
      {
        key: 'clinics',
        header: 'Clinics',
        hideOnMobile: true,
        render: (user) => clinicAccess(user, clinicNames),
      },
      {
        key: 'lastActiveAt',
        header: 'Last sign-in',
        hideOnMobile: true,
        render: (user) => {
          if (user.lastActiveAt) return formatRelativeTime(user.lastActiveAt);
          return user.mustChangePassword ? 'Invite pending' : 'Never';
        },
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (user) => <StatusBadge status={user.status} />,
      },
    ],
    [clinicNames],
  );

  const filter = (key, label, options, placeholder) => (
    <Select
      label={label}
      hideLabel
      value={query.filters[key]}
      onChange={(event) => query.setFilter(key, event.target.value)}
      options={options}
      placeholder={placeholder}
      containerClassName={styles.filter}
    />
  );

  return (
    <DataTable
      title="Users"
      caption={`${tenant.organizationName} users`}
      columns={columns}
      data={users}
      loading={loading}
      error={error}
      onRetry={reload}
      search={{
        value: query.search,
        onChange: query.setSearch,
        placeholder: 'Search name or email…',
      }}
      toolbar={
        <>
          {clinicOptions.length > 1 &&
            filter('clinicId', 'Filter by clinic', clinicOptions, 'All clinics')}
          {filter('status', 'Filter by status', TENANT_USER_STATUS_OPTIONS, 'All statuses')}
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
      emptyState={{
        icon: UsersRound,
        title: query.hasActiveFilters ? 'No users match your filters' : 'No users yet',
        description: query.hasActiveFilters
          ? 'Try adjusting your search or filters.'
          : 'The owner adds their team after signing in.',
      }}
    />
  );
};

export default TenantUsers;
