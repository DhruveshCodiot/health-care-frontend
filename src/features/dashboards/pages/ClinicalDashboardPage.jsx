import { useMemo } from 'react';
import { DashboardGrid, DashboardShell, GridItem, KpiGrid } from '../components';
import AdmissionsByDepartmentCard from '../components/clinical/AdmissionsByDepartmentCard';
import ClinicalActivityCard from '../components/clinical/ClinicalActivityCard';
import CriticalLabsCard from '../components/clinical/CriticalLabsCard';
import EarlyWarningCard from '../components/clinical/EarlyWarningCard';
import IsolationCard from '../components/clinical/IsolationCard';
import TopDiagnosesCard from '../components/clinical/TopDiagnosesCard';
import { DASHBOARD_TYPES } from '../dashboardConstants';
import { useRoleDashboard } from '../dashboardsHooks';
import { buildClinicalKpis } from '../utils/clinical';

/** Hospital-wide clinical oversight: deterioration, critical results, case mix and infection control. */
const ClinicalDashboardPage = () => {
  const { data, loading, refreshing, error, lastUpdated, reload } = useRoleDashboard(
    DASHBOARD_TYPES.CLINICAL,
  );
  const kpis = useMemo(() => buildClinicalKpis(data?.summary), [data?.summary]);

  return (
    <DashboardShell
      title="Clinical Dashboard"
      subtitle="Inpatient acuity, early warning scores and critical results across all wards"
      data={data}
      loading={loading}
      refreshing={refreshing}
      error={error}
      lastUpdated={lastUpdated}
      onRefresh={reload}
      errorTitle="Unable to load the clinical dashboard"
    >
      <KpiGrid items={kpis} label="Clinical key metrics" />
      <DashboardGrid>
        <GridItem span={8}>
          <EarlyWarningCard rows={data?.earlyWarning} />
        </GridItem>
        <GridItem span={4}>
          <CriticalLabsCard labs={data?.criticalLabs} />
        </GridItem>
        <GridItem span={8}>
          <AdmissionsByDepartmentCard rows={data?.admissionsByDepartment ?? []} />
        </GridItem>
        <GridItem span={4}>
          <TopDiagnosesCard data={data?.topDiagnoses} />
        </GridItem>
        <GridItem span={6}>
          <IsolationCard rows={data?.isolation} />
        </GridItem>
        <GridItem span={6}>
          <ClinicalActivityCard events={data?.activity} />
        </GridItem>
      </DashboardGrid>
    </DashboardShell>
  );
};

export default ClinicalDashboardPage;
