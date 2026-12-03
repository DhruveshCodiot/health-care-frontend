import { useMemo } from 'react';
import { CircleCheck, Pencil, Power, RotateCcw, UserPlus, UsersRound } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  ImageViewer,
  Select,
  StatusBadge,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import platformStyles from '@/features/platform/components/Platform.module.css';
import { formatRelativeTime } from '@/utils/formatDate';
import UserFormModal from '../components/UserFormModal';
import { ROLE_VARIANT, STATUS, STATUS_OPTIONS } from '../organizationConstants';
import { clinicAccessLabel } from '../organizationHelpers';
import {
  useOrgAccess,
  useOrgClinics,
  useOrgPermissions,
  useOrgRoles,
  useOrgUsers,
} from '../organizationHooks';
import styles from '../components/Organization.module.css';

/**
 * Organization users: who can sign in, their role (with any extra permissions), the clinics
 * they work at and whether their account is active.
 */
const OrgUsersPage = () => {
  const { roles, loading: rolesLoading } = useOrgRoles();
  const { clinics, loading: clinicsLoading } = useOrgClinics();
  const { groups } = useOrgPermissions();
  const { users, meta, loading, error, reload, query, form, statusChange } = useOrgUsers(roles);
  const { can, email: myEmail } = useOrgAccess();

  const roleOptions = useMemo(
    () => roles.map((role) => ({ value: role.id, label: role.name })),
    [roles],
  );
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
          <div className={platformStyles.identity}>
            <ImageViewer src={user.imageUrl} title={user.name}>
              <Avatar name={user.name} src={user.imageUrl ?? undefined} size="md" />
            </ImageViewer>
            <div className={platformStyles.stacked}>
              <span className={platformStyles.name}>
                {user.name}
                {user.email === myEmail && (
                  <Badge size="sm" variant="info">
                    You
                  </Badge>
                )}
              </span>
              <span className={platformStyles.meta}>{user.email}</span>
            </div>
          </div>
        ),
      },
      {
        key: 'roles',
        header: 'Role',
        render: (user) => (
          <div className={styles.badges}>
            {user.roles.length === 0 && <span className={platformStyles.meta}>No role</span>}
            {user.roles.map((role) => (
              <Badge key={role.id} variant={ROLE_VARIANT[role.code] ?? 'neutral'} size="sm">
                {role.name}
              </Badge>
            ))}
            {user.extraPermissions.length > 0 && (
              <Badge
                variant="success"
                size="sm"
                title={`Extra: ${user.extraPermissions.join(', ')}`}
              >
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
        render: (user) => clinicAccessLabel(user, clinicNames),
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
    [myEmail, clinicNames],
  );

  // Nobody changes their own access or status; the owner's account stays active.
  const rowActions = (user) => [
    {
      key: 'edit',
      label: `Edit ${user.name}`,
      icon: Pencil,
      hidden: user.email === myEmail || !can(OP.MEMBERS_MANAGE),
      onClick: () => form.openEdit(user),
    },
    {
      key: 'status',
      label: user.status === STATUS.ACTIVE ? `Deactivate ${user.name}` : `Activate ${user.name}`,
      icon: user.status === STATUS.ACTIVE ? Power : CircleCheck,
      danger: user.status === STATUS.ACTIVE,
      hidden: user.owner || user.email === myEmail || !can(OP.MEMBERS_MANAGE),
      onClick: () => statusChange.open(user),
    },
  ];

  const filter = (key, label, options, placeholder) => (
    <Select
      label={label}
      hideLabel
      value={query.filters[key]}
      onChange={(event) => query.setFilter(key, event.target.value)}
      options={options}
      placeholder={placeholder}
      containerClassName={platformStyles.filter}
    />
  );

  const statusTarget = statusChange.target;
  const deactivating = statusTarget?.status === STATUS.ACTIVE;

  return (
    <PageContainer
      title="Users"
      subtitle="Everyone with an account in your organization, with their role, clinics and sign-in status"
      actions={
        can(OP.MEMBERS_CREATE) && (
          <Button icon={UserPlus} onClick={form.openCreate}>
            Add user
          </Button>
        )
      }
    >
      <DataTable
        title="All users"
        caption="Organization users"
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
            {filter('roleId', 'Filter by role', roleOptions, 'All roles')}
            {clinicOptions.length > 1 &&
              filter('clinicId', 'Filter by clinic', clinicOptions, 'All clinics')}
            {filter('status', 'Filter by status', STATUS_OPTIONS, 'All statuses')}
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
          title: query.hasActiveFilters ? 'No users match your filters' : 'No users yet',
          description: query.hasActiveFilters
            ? 'Try adjusting your search or filters.'
            : 'Add your team and give each person a role and their clinics.',
        }}
      />

      <UserFormModal
        form={form}
        roles={roles}
        rolesLoading={rolesLoading}
        groups={groups}
        clinics={clinics}
        clinicsLoading={clinicsLoading}
      />

      <ConfirmDialog
        open={statusChange.isOpen}
        title={
          deactivating ? `Deactivate ${statusTarget?.name}?` : `Activate ${statusTarget?.name}?`
        }
        message={
          deactivating
            ? "They are signed out and can't sign in until activated again. Their role and clinics are kept."
            : 'They can sign in again with their role and clinics.'
        }
        confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
        variant={deactivating ? 'danger' : 'primary'}
        loading={statusChange.busy}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.close}
      />
    </PageContainer>
  );
};

export default OrgUsersPage;
