import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardGrid, DashboardShell, GridItem, KpiGrid } from '../components';
import DoctorPicker from '../components/doctor/DoctorPicker';
import LabReviewList from '../components/doctor/LabReviewList';
import RoundsTable from '../components/doctor/RoundsTable';
import ScheduleTimeline from '../components/doctor/ScheduleTimeline';
import TaskList from '../components/doctor/TaskList';
import WeeklyAppointmentsChart from '../components/doctor/WeeklyAppointmentsChart';
import { DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import {
  buildDoctorGreeting,
  buildDoctorKpis,
  buildDoctorSubtitle,
  getDoctorOptions,
} from '../utils/doctor';

/**
 * A doctor's day: ward rounds, clinic timeline, results to sign off and tasks.
 * Doctors always see their own day; other staff pick a doctor (`?doctorId=`).
 */
const DoctorDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const doctorId = searchParams.get('doctorId') ?? undefined;
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.DOCTOR,
    { doctorId },
  );

  const now = new Date();
  const doctor = data?.doctor;
  const kpis = useMemo(() => buildDoctorKpis(data?.stats), [data?.stats]);
  const doctorOptions = useMemo(() => getDoctorOptions(data), [data]);

  const handleDoctorChange = useCallback(
    (id) => {
      const next = new URLSearchParams(searchParams);
      next.set('doctorId', id);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  return (
    <DashboardShell
      title={buildDoctorGreeting(doctor, now)}
      subtitle={doctor ? buildDoctorSubtitle(doctor, now) : undefined}
      documentTitle="Doctor Dashboard"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      actions={
        data?.doctorOptions?.length ? (
          <DoctorPicker
            options={doctorOptions}
            value={doctor?.id}
            onChange={handleDoctorChange}
            disabled={refreshing}
          />
        ) : null
      }
    >
      <KpiGrid items={kpis} />
      <DashboardGrid>
        <GridItem span={8}>
          <RoundsTable rounds={data?.rounds} />
        </GridItem>
        <GridItem span={4}>
          <ScheduleTimeline schedule={data?.schedule} />
        </GridItem>
        <GridItem span={4}>
          <LabReviewList reviews={data?.labReviews} />
        </GridItem>
        <GridItem span={4}>
          <TaskList tasks={data?.tasks} />
        </GridItem>
        <GridItem span={4}>
          <WeeklyAppointmentsChart data={data?.weeklyAppointments} />
        </GridItem>
      </DashboardGrid>
    </DashboardShell>
  );
};

export default DoctorDashboardPage;
