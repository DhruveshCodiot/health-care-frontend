import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs } from '@/components/common';
import { PERMISSIONS } from '@/constants/permissions';
import { usePermission } from '@/hooks/usePermission';
import { DashboardGrid, DashboardShell, GridItem, KpiGrid } from '../components';
import {
  ArAgingCard,
  ClaimsPipelineCard,
  DepartmentRevenueCard,
  PayerMixCard,
  RecentPaymentsCard,
  RevenueTrendCard,
  TopOutstandingCard,
} from '../components/finance';
import styles from '../components/finance/Finance.module.css';
import { DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import {
  DEFAULT_FINANCE_RANGE,
  FINANCE_RANGE_OPTIONS,
  buildFinanceKpis,
  formatRangeSubtitle,
  normalizeFinanceRange,
} from '../utils/finance';

/**
 * Revenue-cycle dashboard for finance / accounts: billing vs collections, receivables,
 * payer mix and the insurance claims pipeline. The period lives in `?range=` so it is shareable.
 */
const FinanceDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const range = normalizeFinanceRange(searchParams.get('range'));
  const params = useMemo(() => ({ range }), [range]);
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.FINANCE,
    params,
  );
  const { can } = usePermission();
  const canOpenBilling = can(PERMISSIONS.BILLING_READ);

  const handleRangeChange = useCallback(
    (next) =>
      setSearchParams(
        (current) => {
          const updated = new URLSearchParams(current);
          if (next === DEFAULT_FINANCE_RANGE) updated.delete('range');
          else updated.set('range', next);
          return updated;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const kpis = useMemo(
    () => buildFinanceKpis(data?.summary, data?.range),
    [data?.summary, data?.range],
  );

  return (
    <DashboardShell
      title="Finance Dashboard"
      subtitle={formatRangeSubtitle(data)}
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      errorTitle="Unable to load the finance dashboard"
      actions={
        <Tabs
          tabs={FINANCE_RANGE_OPTIONS}
          active={range}
          onChange={handleRangeChange}
          variant="pills"
          withPanels={false}
          label="Reporting period"
          className={styles.rangeTabs}
        />
      }
    >
      {data && (
        <>
          <div className={styles.kpis}>
            <KpiGrid items={kpis} label="Financial metrics" />
          </div>

          <DashboardGrid>
            <GridItem span={8}>
              <RevenueTrendCard trend={data.trend} granularity={data.granularity} />
            </GridItem>
            <GridItem span={4} spanTablet={12}>
              <PayerMixCard payers={data.payerMix} />
            </GridItem>

            <GridItem span={4}>
              <ArAgingCard aging={data.aging} />
            </GridItem>
            <GridItem span={4}>
              <DepartmentRevenueCard departments={data.revenueByDepartment} />
            </GridItem>
            <GridItem span={4} spanTablet={12}>
              <ClaimsPipelineCard claims={data.claims} />
            </GridItem>

            <GridItem span={8}>
              <TopOutstandingCard accounts={data.topOutstanding} canOpenInvoices={canOpenBilling} />
            </GridItem>
            <GridItem span={4} spanTablet={12}>
              <RecentPaymentsCard
                payments={data.recentPayments}
                showPaymentsLink={canOpenBilling}
              />
            </GridItem>
          </DashboardGrid>
        </>
      )}
    </DashboardShell>
  );
};

export default FinanceDashboardPage;
