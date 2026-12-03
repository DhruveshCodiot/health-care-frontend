import { useMemo } from 'react';
import { Building2, CircleCheck, Plus, Stethoscope, UsersRound } from 'lucide-react';
import { Button } from '@/components/common';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import { ROUTES } from '@/constants/routes';
import { DashboardGrid, DashboardShell, GridItem, KpiGrid } from '@/features/dashboards/components';
import { formatNumber } from '@/utils/formatCurrency';
import {
  AttentionCard,
  ClinicUsageCard,
  ModuleAdoptionCard,
  RecentTenantsCard,
  TenantGrowthCard,
  TenantStatusCard,
} from '../components/TenantDashboardCards';
import { usePlatformAccess, useTenantDashboard } from '../platformHooks';

const buildKpis = (summary) => {
  const capacity = summary.clinicCapacity
    ? Math.round((summary.clinicsUsed / summary.clinicCapacity) * 100)
    : 0;
  return [
    {
      key: 'tenants',
      title: 'Tenants',
      value: formatNumber(summary.tenants),
      icon: Building2,
      tone: 'primary',
      description: `${summary.newThisMonth} added in the last 30 days`,
    },
    {
      key: 'active',
      title: 'Active tenants',
      value: formatNumber(summary.active),
      icon: CircleCheck,
      tone: 'success',
      description: `${summary.invited} invited · ${summary.suspended} suspended`,
    },
    {
      key: 'clinics',
      title: 'Clinics',
      value: `${formatNumber(summary.clinicsUsed)} / ${formatNumber(summary.clinicCapacity)}`,
      icon: Stethoscope,
      tone: 'purple',
      description: `${capacity}% of allowed clinics in use`,
    },
    {
      key: 'users',
      title: 'Tenant users',
      value: formatNumber(summary.users),
      icon: UsersRound,
      tone: 'info',
      description: `${formatNumber(summary.activeUsers)} active across all tenants`,
    },
  ];
};

/** Platform console home: tenant KPIs, growth, status, module adoption and follow-ups. */
const TenantDashboardPage = () => {
  const { data, loading, refreshing, error, lastUpdated, reload } = useTenantDashboard();
  const { can } = usePlatformAccess();
  const canOpen = can(PP.TENANTS_VIEW);
  const kpis = useMemo(() => (data ? buildKpis(data.summary) : []), [data]);

  return (
    <DashboardShell
      title="Tenant Dashboard"
      subtitle="How organizations on the platform are growing and what needs a look"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      errorTitle="Unable to load the tenant dashboard"
      actions={
        can(PP.TENANTS_CREATE) && (
          <Button icon={Plus} to={ROUTES.TENANT_NEW}>
            New Tenant
          </Button>
        )
      }
    >
      {data && (
        <>
          <KpiGrid items={kpis} label="Tenant metrics" />

          <DashboardGrid>
            <GridItem span={8}>
              <TenantGrowthCard growth={data.growth} />
            </GridItem>
            <GridItem span={4} spanTablet={12}>
              <TenantStatusCard status={data.status} />
            </GridItem>

            <GridItem span={6}>
              <ModuleAdoptionCard modules={data.moduleAdoption} />
            </GridItem>
            <GridItem span={6}>
              <ClinicUsageCard usage={data.clinicUsage} canOpen={canOpen} />
            </GridItem>

            <GridItem span={6}>
              <AttentionCard items={data.attention} canOpen={canOpen} />
            </GridItem>
            <GridItem span={6}>
              <RecentTenantsCard tenants={data.recent} canOpen={canOpen} />
            </GridItem>
          </DashboardGrid>
        </>
      )}
    </DashboardShell>
  );
};

export default TenantDashboardPage;
