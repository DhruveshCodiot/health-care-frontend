import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Select from '@/components/common/Select';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { getFullName } from '@/utils/helpers';
import { DashboardGrid, DashboardShell, GridItem, KpiGrid } from '../components';
import AcuityBoardCard from '../components/nurseStation/AcuityBoardCard';
import HandoverCard from '../components/nurseStation/HandoverCard';
import MedicationScheduleCard from '../components/nurseStation/MedicationScheduleCard';
import NurseCallsCard from '../components/nurseStation/NurseCallsCard';
import ShiftTasksCard from '../components/nurseStation/ShiftTasksCard';
import VitalsDueCard from '../components/nurseStation/VitalsDueCard';
import styles from '../components/nurseStation/NurseStation.module.css';
import { DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import {
  applyAdministrations,
  buildNurseKpis,
  shiftLabel,
  summarizeMar,
} from '../utils/nurseStation';

/** Ward-level nursing view: census and acuity, MAR, observations, calls, tasks and handover. */
const NurseStationDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const ward = searchParams.get('ward') ?? undefined;
  const params = useMemo(() => ({ ward }), [ward]);
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.NURSE_STATION,
    params,
  );
  const { user } = useAuth();
  const toast = useToast();

  // Optimistic, session-local administrations keyed by dose id (stable across refreshes).
  const [administered, setAdministered] = useState({});
  const medications = useMemo(
    () => applyAdministrations(data?.medications, administered),
    [data?.medications, administered],
  );
  const kpis = useMemo(
    () => buildNurseKpis(data?.summary, summarizeMar(medications)),
    [data?.summary, medications],
  );

  const recorder = getFullName(user) || 'You';
  const markGiven = useCallback(
    (dose) => {
      setAdministered((current) => ({
        ...current,
        [dose.id]: { givenAt: new Date().toISOString(), givenBy: recorder },
      }));
      toast.success('Medication recorded', `${dose.medication} given to ${dose.patientName}`);
    },
    [recorder, toast],
  );

  const changeWard = (event) => {
    const next = new URLSearchParams(searchParams);
    next.set('ward', event.target.value);
    setSearchParams(next);
  };

  const wardSelect = data?.wards?.length ? (
    <Select
      label="Ward"
      hideLabel
      value={ward ?? data.ward.key}
      onChange={changeWard}
      options={data.wards.map((item) => ({ value: item.key, label: item.name }))}
      containerClassName={styles.wardSelect}
    />
  ) : null;

  const subtitle = data
    ? [
        `${data.ward.name} ward`,
        shiftLabel(data.shift),
        data.shift.chargeNurse ? `Charge nurse ${data.shift.chargeNurse}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Ward census, medications and observations for the current shift';

  return (
    <DashboardShell
      title="Nurse Station"
      subtitle={subtitle}
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      actions={wardSelect}
      errorTitle="Unable to load the nurse station"
    >
      <KpiGrid items={kpis} label="Ward key metrics" />
      <DashboardGrid>
        <GridItem span={12}>
          <AcuityBoardCard beds={data?.beds} wardName={data?.ward.name} />
        </GridItem>
        <GridItem span={8}>
          <MedicationScheduleCard medications={medications} onMarkGiven={markGiven} />
        </GridItem>
        <GridItem span={4}>
          <VitalsDueCard rows={data?.vitalsDue} />
        </GridItem>
        <GridItem span={4}>
          <NurseCallsCard alerts={data?.alerts} />
        </GridItem>
        <GridItem span={4}>
          <ShiftTasksCard tasks={data?.tasks} shiftLabel={shiftLabel(data?.shift)} />
        </GridItem>
        <GridItem span={4}>
          <HandoverCard notes={data?.handover} nurses={data?.shift?.nurses} />
        </GridItem>
      </DashboardGrid>
    </DashboardShell>
  );
};

export default NurseStationDashboardPage;
