import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '@/hooks/useToast';
import { DashboardGrid, DashboardShell, GridItem } from '../components';
import BillingCard from '../components/patientPortal/BillingCard';
import CareTeamCard from '../components/patientPortal/CareTeamCard';
import MedicationsCard from '../components/patientPortal/MedicationsCard';
import MessagesCard from '../components/patientPortal/MessagesCard';
import PatientPicker from '../components/patientPortal/PatientPicker';
import TestResultsCard from '../components/patientPortal/TestResultsCard';
import UpcomingAppointmentsCard from '../components/patientPortal/UpcomingAppointmentsCard';
import VitalsTrendCard from '../components/patientPortal/VitalsTrendCard';
import WelcomeCard from '../components/patientPortal/WelcomeCard';
import { DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import { PREVIEW_ACTION_MESSAGE } from '../utils/patientPortal';

/** Staff preview of the patient portal home screen (`?patientId=`). */
const PatientPortalDashboardPage = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const patientId = searchParams.get('patientId') ?? undefined;
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.PATIENT_PORTAL,
    { patientId },
  );

  const handlePatientChange = useCallback(
    (id) => {
      const next = new URLSearchParams(searchParams);
      next.set('patientId', id);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handlePreviewAction = useCallback(
    (action) => toast.info(`${action} is a patient action`, PREVIEW_ACTION_MESSAGE),
    [toast],
  );

  return (
    <DashboardShell
      title="Patient Portal"
      subtitle="Preview what a patient sees when they sign in"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      actions={
        data?.patientOptions?.length ? (
          <PatientPicker
            options={data.patientOptions}
            value={data.patient?.id}
            onChange={handlePatientChange}
            disabled={refreshing}
          />
        ) : null
      }
    >
      {data?.patient && (
        <>
          <WelcomeCard patient={data.patient} />
          <DashboardGrid>
            <GridItem span={7} spanTablet={6}>
              <UpcomingAppointmentsCard
                appointments={data.upcomingAppointments}
                onPreviewAction={handlePreviewAction}
              />
            </GridItem>
            <GridItem span={5} spanTablet={6}>
              <MedicationsCard medications={data.medications} />
            </GridItem>
            <GridItem span={7} spanTablet={6}>
              <TestResultsCard results={data.testResults} />
            </GridItem>
            <GridItem span={5} spanTablet={6}>
              <BillingCard billing={data.billing} />
            </GridItem>
            <GridItem span={7} spanTablet={6}>
              <VitalsTrendCard trend={data.vitalsTrend} latest={data.latestVitals} />
            </GridItem>
            <GridItem span={5} spanTablet={6}>
              <CareTeamCard team={data.careTeam} />
            </GridItem>
            <GridItem span={12}>
              <MessagesCard messages={data.messages} />
            </GridItem>
          </DashboardGrid>
        </>
      )}
    </DashboardShell>
  );
};

export default PatientPortalDashboardPage;
