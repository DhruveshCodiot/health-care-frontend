import { useMemo } from 'react';
import { LayoutGrid } from 'lucide-react';
import { Button } from '@/components/common';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { usePermission } from '@/hooks/usePermission';
import { DashboardGrid, DashboardShell, GridItem, KpiGrid } from '../components';
import {
  AdmissionQueueCard,
  CapacityAlertsCard,
  CleaningQueueCard,
  ExpectedDischargesCard,
  OccupancyTrendCard,
  TurnoverByWardCard,
  WardOccupancyCard,
} from '../components/bedManagement';
import styles from '../components/bedManagement/BedManagement.module.css';
import { DASHBOARD_REFRESH_MS, DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import { buildBedKpis } from '../utils/bedManagement';

const REFRESH_OPTIONS = { refreshInterval: DASHBOARD_REFRESH_MS.LIVE };

/**
 * Capacity command centre for bed managers: live occupancy, flow in (admission queue) and out
 * (discharges), housekeeping turnover and wards close to capacity. The bed-by-bed map lives on
 * the Beds page (ROUTES.BEDS).
 */
const BedManagementDashboardPage = () => {
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.BED_MANAGEMENT,
    undefined,
    REFRESH_OPTIONS,
  );
  const { can } = usePermission();
  const canViewBeds = can(PERMISSIONS.BEDS_READ);
  const kpis = useMemo(() => buildBedKpis(data?.summary), [data?.summary]);
  const threshold = data?.thresholds?.capacityAlert;

  return (
    <DashboardShell
      title="Bed Management"
      subtitle="Capacity, patient flow and bed turnover across every ward · refreshes every 30 seconds"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      errorTitle="Unable to load bed management"
      actions={
        canViewBeds && (
          <Button variant="secondary" icon={LayoutGrid} to={ROUTES.BEDS}>
            Bed map
          </Button>
        )
      }
    >
      {data && (
        <>
          <div className={styles.kpis}>
            <KpiGrid items={kpis} label="Capacity metrics" />
          </div>

          <DashboardGrid>
            <GridItem span={8}>
              <OccupancyTrendCard
                trend={data.occupancyTrend}
                currentRate={data.summary.occupancyRate}
                threshold={threshold}
              />
            </GridItem>
            <GridItem span={4} spanTablet={12}>
              <CapacityAlertsCard alerts={data.alerts} wards={data.wards} threshold={threshold} />
            </GridItem>

            <GridItem span={7}>
              <WardOccupancyCard wards={data.wards} showBedMapLink={canViewBeds} />
            </GridItem>
            <GridItem span={5} spanTablet={12}>
              <TurnoverByWardCard turnover={data.turnoverByWard} />
            </GridItem>

            <GridItem span={7}>
              <AdmissionQueueCard
                queue={data.admissionQueue}
                showAdmissionsLink={can(PERMISSIONS.ADMISSIONS_READ)}
              />
            </GridItem>
            <GridItem span={5} spanTablet={12}>
              <CleaningQueueCard queue={data.cleaningQueue} />
            </GridItem>

            <GridItem span={12}>
              <ExpectedDischargesCard
                discharges={data.expectedDischarges}
                readyCount={data.summary.readyDischarges}
                delayedCount={data.summary.delayedDischarges}
              />
            </GridItem>
          </DashboardGrid>
        </>
      )}
    </DashboardShell>
  );
};

export default BedManagementDashboardPage;
