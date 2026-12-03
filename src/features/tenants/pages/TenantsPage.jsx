import { useMemo } from 'react';
import { Ban, Building2, Link2, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { Avatar, Button, ConfirmDialog, DataTable, Select, StatusBadge } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { usePlatformAccess } from '@/features/platform/platformHooks';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { formatDate, formatRelativeTime } from '@/utils/formatDate';
import TenantStats from '../components/TenantStats';
import { TENANT_STATUS, TENANT_STATUS_OPTIONS } from '../tenantConstants';
import { useTenantDirectory } from '../tenantHooks';
import { workspacePath } from '../tenantHelpers';
import styles from './Tenants.module.css';

/** Platform console: every organization (tenant), its workspace, admin and first clinic. */
const TenantsPage = () => {
  const { tenants, meta, loading, error, reload, query, stats, copyWorkspaceLink, statusChange } =
    useTenantDirectory();
  const navigate = useNavigate();
  const { can } = usePlatformAccess();
  const canCreate = can(PP.TENANTS_CREATE);
  const canChangeStatus = can(PP.TENANTS_STATUS);

  const columns = useMemo(
    () => [
      {
        key: 'organizationName',
        header: 'Organization',
        sortable: true,
        primary: true,
        render: (tenant) => (
          <div className={styles.identity}>
            <Avatar name={tenant.organizationName} size="sm" />
            <div className={styles.stacked}>
              <span className={styles.name}>{tenant.organizationName}</span>
              <span className={styles.meta}>
                <span className="mono">{workspacePath(tenant.workspace)}</span>
              </span>
            </div>
          </div>
        ),
      },
      {
        key: 'adminName',
        header: 'Administrator',
        render: (tenant) => (
          <div className={styles.stacked}>
            <span>{tenant.adminName}</span>
            <span className={styles.meta}>{tenant.adminEmail}</span>
          </div>
        ),
      },
      {
        key: 'clinicCount',
        header: 'Clinics',
        sortable: true,
        hideOnMobile: true,
        render: (tenant) => (
          <div className={styles.stacked}>
            <span>{tenant.primaryClinicName}</span>
            <span className={styles.meta}>
              {[tenant.primaryClinicCity, `${tenant.clinicCount} of ${tenant.clinicLimit} clinics`]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        ),
      },
      { key: 'userCount', header: 'Users', sortable: true, align: 'right', hideOnMobile: true },
      {
        key: 'createdAt',
        header: 'Created',
        sortable: true,
        hideOnMobile: true,
        render: (tenant) => (
          <div className={styles.stacked}>
            <span>{formatDate(tenant.createdAt)}</span>
            <span className={styles.meta}>
              {tenant.lastActiveAt
                ? `Active ${formatRelativeTime(tenant.lastActiveAt)}`
                : 'Not signed in yet'}
            </span>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (tenant) => <StatusBadge status={tenant.status} />,
      },
    ],
    [],
  );

  const rowActions = (tenant) => [
    {
      key: 'copy',
      label: `Copy workspace link for ${tenant.organizationName}`,
      icon: Link2,
      onClick: () => copyWorkspaceLink(tenant),
    },
    tenant.status === TENANT_STATUS.SUSPENDED
      ? {
          key: 'reactivate',
          label: `Reactivate ${tenant.organizationName}`,
          icon: ShieldCheck,
          hidden: !canChangeStatus,
          onClick: () => statusChange.open(tenant),
        }
      : {
          key: 'suspend',
          label: `Suspend ${tenant.organizationName}`,
          icon: Ban,
          danger: true,
          hidden: !canChangeStatus,
          onClick: () => statusChange.open(tenant),
        },
  ];

  const target = statusChange.target;
  const suspending = target && target.status !== TENANT_STATUS.SUSPENDED;

  return (
    <PageContainer
      title="Tenants"
      subtitle="Organizations on the platform, their workspaces, administrators and clinics"
      actions={
        canCreate && (
          <Button icon={Plus} to={ROUTES.TENANT_NEW}>
            New Tenant
          </Button>
        )
      }
    >
      <TenantStats
        stats={stats.stats}
        loading={stats.loading}
        error={stats.error}
        onRetry={stats.reload}
      />

      <DataTable
        title="All tenants"
        caption="Tenants"
        columns={columns}
        data={tenants}
        loading={loading}
        error={error}
        onRetry={reload}
        search={{
          value: query.search,
          onChange: query.setSearch,
          placeholder: 'Search organization, workspace, admin or clinic…',
        }}
        toolbar={
          <>
            <Select
              label="Filter by status"
              hideLabel
              value={query.filters.status}
              onChange={(event) => query.setFilter('status', event.target.value)}
              options={TENANT_STATUS_OPTIONS}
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
        onRowClick={(tenant) => navigate(buildPath(ROUTES.TENANT_DETAILS, { id: tenant.id }))}
        emptyState={{
          icon: Building2,
          title: query.hasActiveFilters ? 'No tenants match your filters' : 'No tenants yet',
          description: query.hasActiveFilters
            ? 'Try adjusting your search or filters.'
            : 'Create the first organization with its admin account and clinic.',
          action: query.hasActiveFilters ? (
            <Button variant="outline" onClick={query.resetFilters}>
              Clear filters
            </Button>
          ) : (
            canCreate && (
              <Button icon={Plus} to={ROUTES.TENANT_NEW}>
                New Tenant
              </Button>
            )
          ),
        }}
      />

      <ConfirmDialog
        open={statusChange.isOpen}
        title={
          suspending
            ? `Suspend ${target?.organizationName}?`
            : `Reactivate ${target?.organizationName}?`
        }
        message={
          suspending
            ? 'Everyone in this organization is signed out and cannot sign in until it is reactivated. Their data is kept.'
            : 'Members of this organization can sign in again.'
        }
        confirmLabel={suspending ? 'Suspend tenant' : 'Reactivate'}
        variant={suspending ? 'danger' : 'primary'}
        loading={statusChange.saving}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.close}
      />
    </PageContainer>
  );
};

export default TenantsPage;
