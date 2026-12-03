import { useMemo } from 'react';
import { DashboardGrid, DashboardShell, GridItem } from '../components';
import AmbulancesCard from '../components/emergency/AmbulancesCard';
import ArrivalsCard from '../components/emergency/ArrivalsCard';
import BoardingCard from '../components/emergency/BoardingCard';
import EmergencyKpis from '../components/emergency/EmergencyKpis';
import TrackingBoardCard from '../components/emergency/TrackingBoardCard';
import TriageCard from '../components/emergency/TriageCard';
import { DASHBOARD_REFRESH_MS, DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import { buildEmergencyKpis } from '../utils/emergency';

const REFRESH = { refreshInterval: DASHBOARD_REFRESH_MS.LIVE };

/** Live emergency department board - refreshes every 30 seconds. */
const EmergencyDashboardPage = () => {
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.EMERGENCY,
    undefined,
    REFRESH,
  );
  const kpis = useMemo(
    () => buildEmergencyKpis(data?.summary, data?.ambulances),
    [data?.summary, data?.ambulances],
  );

  return (
    <DashboardShell
      title="Emergency Department"
      subtitle="Live patient flow, triage and ambulance arrivals · refreshes every 30 seconds"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      errorTitle="Unable to load the emergency dashboard"
    >
      <EmergencyKpis items={kpis} />
      <DashboardGrid>
        <GridItem span={4}>
          <TriageCard triage={data?.triage} />
        </GridItem>
        <GridItem span={8}>
          <ArrivalsCard data={data?.arrivalsByHour} total={data?.summary?.arrivalsToday ?? 0} />
        </GridItem>
        <GridItem span={12}>
          <TrackingBoardCard board={data?.board} />
        </GridItem>
        <GridItem span={6}>
          <AmbulancesCard ambulances={data?.ambulances} />
        </GridItem>
        <GridItem span={6}>
          <BoardingCard boarding={data?.boarding} />
        </GridItem>
      </DashboardGrid>
    </DashboardShell>
  );
};

export default EmergencyDashboardPage;
