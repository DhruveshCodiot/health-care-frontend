import { useCallback, useMemo, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { DashboardGrid, DashboardShell, GridItem } from '../components';
import CheckInQueue from '../components/frontDesk/CheckInQueue';
import DoctorAvailabilityBoard from '../components/frontDesk/DoctorAvailabilityBoard';
import FrontDeskKpis from '../components/frontDesk/FrontDeskKpis';
import HourlyAppointmentsChart from '../components/frontDesk/HourlyAppointmentsChart';
import QuickActions from '../components/frontDesk/QuickActions';
import RecentRegistrations from '../components/frontDesk/RecentRegistrations';
import styles from '../components/frontDesk/FrontDesk.module.css';
import { DASHBOARD_REFRESH_MS, DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import { applyCheckIns, buildFrontDeskKpis, summarizeQueue } from '../utils/frontDesk';

/** Reception board: live check-in queue, doctor availability and shortcuts. Refreshes every 30s. */
const FrontDeskDashboardPage = () => {
  const toast = useToast();
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.FRONT_DESK,
    undefined,
    { refreshInterval: DASHBOARD_REFRESH_MS.LIVE },
  );
  // Optimistic check-ins (visit id -> arrival time) kept across background refreshes.
  const [checkIns, setCheckIns] = useState({});

  const queue = useMemo(() => applyCheckIns(data?.queue, checkIns), [data?.queue, checkIns]);
  const kpis = useMemo(
    () => buildFrontDeskKpis(data?.stats, summarizeQueue(queue)),
    [data?.stats, queue],
  );

  const handleCheckIn = useCallback(
    (visit) => {
      setCheckIns((current) => ({ ...current, [visit.id]: new Date().toISOString() }));
      toast.success('Patient checked in', `${visit.patientName} (${visit.token}) is in the queue.`);
    },
    [toast],
  );

  return (
    <DashboardShell
      title="Front Desk"
      subtitle="Today's arrivals, queue and doctor availability"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
    >
      <FrontDeskKpis items={kpis} />
      <DashboardGrid>
        <GridItem span={8}>
          <CheckInQueue queue={queue} onCheckIn={handleCheckIn} />
        </GridItem>
        <GridItem span={4} spanTablet={12}>
          <div className={styles.sideColumn}>
            <QuickActions />
            <RecentRegistrations patients={data?.recentRegistrations} />
          </div>
        </GridItem>
        <GridItem span={7}>
          <DoctorAvailabilityBoard doctors={data?.doctors} />
        </GridItem>
        <GridItem span={5} spanTablet={12}>
          <HourlyAppointmentsChart data={data?.appointmentsByHour} />
        </GridItem>
      </DashboardGrid>
    </DashboardShell>
  );
};

export default FrontDeskDashboardPage;
