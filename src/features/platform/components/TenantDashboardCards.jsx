import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { AlertTriangle, Blocks, Building2, MailWarning, PieChart, Stethoscope } from 'lucide-react';
import { selectTheme } from '@/app/slices/uiSlice';
import { AreaChart, BarChart, DonutChart } from '@/components/charts';
import { Card, EmptyState, ProgressBar, StatusBadge } from '@/components/common';
import { STATUS_META } from '@/constants/status';
import { ROUTES, buildPath } from '@/constants/routes';
import { ListRows } from '@/features/dashboards/components';
import { workspacePath } from '@/features/tenants/tenantHelpers';
import { Link } from '@/routes/workspaceNavigation';
import { formatRelativeTime } from '@/utils/formatDate';
import styles from './TenantDashboard.module.css';

const tenantLink = (id, canOpen) =>
  canOpen ? buildPath(ROUTES.TENANT_DETAILS, { id }) : undefined;

/** Tenant states use the reserved status colours (with labels), never the categorical ones. */
const STATUS_TOKENS = {
  active: '--color-success',
  invited: '--color-info',
  suspended: '--color-danger',
};
const STATUS_FALLBACK = { active: '#16a34a', invited: '#0284c7', suspended: '#dc2626' };

const useStatusColors = () => {
  const theme = useSelector(selectTheme);
  return useMemo(() => {
    if (typeof window === 'undefined') return STATUS_FALLBACK;
    const css = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      Object.entries(STATUS_TOKENS).map(([status, token]) => [
        status,
        css.getPropertyValue(token).trim() || STATUS_FALLBACK[status],
      ]),
    );
    // `theme` is the cache key: tokens change with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
};

const GROWTH_SERIES = [{ key: 'tenants', label: 'Tenants' }];

/** Tenants on the platform at the end of each month. */
export const TenantGrowthCard = ({ growth }) => {
  const added = growth.reduce((sum, month) => sum + month.added, 0);
  return (
    <Card
      title="Tenant growth"
      subtitle={`Tenants on the platform by month · ${added} added in ${growth.length} months`}
    >
      <AreaChart
        data={growth}
        xKey="label"
        series={GROWTH_SERIES}
        height={260}
        ariaLabel="Tenants on the platform by month"
      />
    </Card>
  );
};

/** Active / invited / suspended share. */
export const TenantStatusCard = ({ status }) => {
  const colors = useStatusColors();
  const data = status.map((item) => ({
    name: STATUS_META[item.status]?.label ?? item.status,
    value: item.value,
    color: colors[item.status],
  }));
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <Card title="Tenant status" subtitle="Where every organization stands">
      {total > 0 ? (
        <div className={styles.donut}>
          <DonutChart
            data={data}
            size={180}
            centerValue={total}
            centerLabel="tenants"
            ariaLabel="Tenants by status"
          />
        </div>
      ) : (
        <EmptyState compact icon={PieChart} title="No tenants yet" />
      )}
    </Card>
  );
};

const ADOPTION_SERIES = [{ key: 'percent', label: 'Tenants using it' }];

/** Share of live (not suspended) tenants with each optional module switched on. */
export const ModuleAdoptionCard = ({ modules }) => (
  <Card title="Module adoption" subtitle="Share of live tenants with each optional module on">
    {modules.length ? (
      <BarChart
        data={modules}
        xKey="label"
        series={ADOPTION_SERIES}
        layout="vertical"
        height={Math.max(200, modules.length * 34 + 24)}
        barSize={16}
        valueFormatter={(value) => `${value}%`}
        ariaLabel="Module adoption across tenants"
      />
    ) : (
      <EmptyState compact icon={Blocks} title="No optional modules" />
    )}
  </Card>
);

/** Tenants closest to their clinic limit. */
export const ClinicUsageCard = ({ usage, canOpen }) => (
  <Card title="Clinic limits" subtitle="Tenants closest to the clinics they're allowed">
    {usage.length ? (
      <ul className={styles.usage} aria-label="Clinic usage by tenant">
        {usage.map((item) => {
          const full = item.used >= item.limit;
          const href = tenantLink(item.id, canOpen);
          return (
            <li key={item.id}>
              <div className={styles.usageHead}>
                <span className={styles.usageName}>
                  {href ? <Link to={href}>{item.organizationName}</Link> : item.organizationName}
                </span>
                <span className={styles.usageValue}>
                  {item.used} of {item.limit}
                </span>
              </div>
              <ProgressBar
                value={item.used}
                max={item.limit}
                variant={full ? 'warning' : 'primary'}
                size="sm"
              />
            </li>
          );
        })}
      </ul>
    ) : (
      <EmptyState compact icon={Stethoscope} title="No clinics yet" />
    )}
  </Card>
);

const ATTENTION_ICONS = { danger: AlertTriangle, warning: MailWarning, info: Stethoscope };

/** Suspended tenants, invites not accepted, tenants at their clinic limit. */
export const AttentionCard = ({ items, canOpen }) => (
  <Card
    title="Needs attention"
    subtitle={`${items.length} ${items.length === 1 ? 'tenant' : 'tenants'}`}
  >
    <ListRows
      label="Tenants needing attention"
      items={items.map((item) => ({
        id: item.id,
        title: item.organizationName,
        subtitle: item.reason,
        icon: ATTENTION_ICONS[item.tone] ?? AlertTriangle,
        tone: item.tone,
        to: tenantLink(item.id, canOpen),
      }))}
      empty={{ title: 'All tenants look healthy', icon: Building2 }}
    />
  </Card>
);

/** The newest organizations. */
export const RecentTenantsCard = ({ tenants, canOpen }) => (
  <Card title="Recently added" subtitle="The newest organizations on the platform">
    <ListRows
      label="Recently added tenants"
      items={tenants.map((tenant) => ({
        id: tenant.id,
        title: tenant.organizationName,
        subtitle: `${workspacePath(tenant.workspace)} · ${tenant.adminName}`,
        meta: formatRelativeTime(tenant.createdAt),
        trailing: <StatusBadge status={tenant.status} size="sm" />,
        avatarName: tenant.organizationName,
        to: tenantLink(tenant.id, canOpen),
      }))}
      empty={{ title: 'No tenants yet', icon: Building2 }}
    />
  </Card>
);
