import { useId, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, BedDouble, CalendarCheck, IdCard, Stethoscope, Users } from 'lucide-react';
import {
  Button,
  ErrorState,
  ProgressBar,
  SkeletonCard,
  StatCard,
  TabPanel,
  Tabs,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES } from '@/constants/routes';
import { formatNumber, formatPercent } from '@/utils/formatCurrency';
import { useDepartmentDetails, useDepartmentTab } from '../departmentHooks';
import { DEPARTMENT_TABS } from '../departmentConstants';
import { occupancyTone } from '../departmentHelpers';
import DepartmentBedsTab from '../components/DepartmentBedsTab';
import DepartmentDoctorsTab from '../components/DepartmentDoctorsTab';
import DepartmentHeader from '../components/DepartmentHeader';
import DepartmentPatientsTab from '../components/DepartmentPatientsTab';
import DepartmentStatisticsTab from '../components/DepartmentStatisticsTab';

const NOT_FOUND_MESSAGE = 'This department may have been removed, or the link is incorrect.';

const DepartmentDetailsPage = () => {
  const { id } = useParams();
  const tabsId = useId();
  const {
    department,
    loading,
    error,
    stats,
    charts,
    statsLoading,
    statsError,
    reload,
    reloadStats,
  } = useDepartmentDetails(id);
  const [activeTab, setActiveTab] = useDepartmentTab();
  const summary = stats?.summary;

  const tabs = useMemo(
    () => [
      { key: DEPARTMENT_TABS.DOCTORS, label: 'Doctors', count: summary?.doctorsCount },
      { key: DEPARTMENT_TABS.BEDS, label: 'Beds', count: summary?.totalBeds },
      { key: DEPARTMENT_TABS.PATIENTS, label: 'Patients', count: summary?.patientsCount },
      { key: DEPARTMENT_TABS.STATISTICS, label: 'Statistics' },
    ],
    [summary],
  );

  const backButton = (
    <Button variant="ghost" icon={ArrowLeft} to={ROUTES.DEPARTMENTS}>
      All departments
    </Button>
  );

  if (loading) {
    return (
      <PageContainer title="Department" actions={backButton}>
        <div className="stack" aria-busy="true" aria-label="Loading department">
          <SkeletonCard lines={3} height={150} />
          <div className="grid grid-4">
            {Array.from({ length: 4 }, (_, index) => (
              <StatCard key={index} title="" value="" loading />
            ))}
          </div>
          <SkeletonCard lines={6} height={320} />
        </div>
      </PageContainer>
    );
  }

  if (error || !department) {
    const notFound = error?.status === 404;
    return (
      <PageContainer title="Department" actions={backButton}>
        <ErrorState
          title={notFound ? 'Department not found' : 'Unable to load department'}
          message={notFound ? NOT_FOUND_MESSAGE : error?.message}
          onRetry={notFound ? undefined : reload}
        />
      </PageContainer>
    );
  }

  const hasBeds = department.totalBeds > 0;

  return (
    <PageContainer title="Department" documentTitle={department.name} actions={backButton}>
      <DepartmentHeader department={department} />

      <section className="grid grid-4" aria-label="Department statistics">
        <StatCard
          title="Doctors"
          value={formatNumber(summary?.doctorsCount ?? department.doctorsCount)}
          icon={Stethoscope}
          tone="primary"
          description={
            summary ? `${formatNumber(summary.doctorsAvailable)} available now` : undefined
          }
          loading={statsLoading}
        />
        <StatCard
          title="Patients"
          value={formatNumber(summary?.patientsCount ?? department.patientsCount)}
          icon={Users}
          tone="accent"
          description={
            summary
              ? `${formatNumber(summary.inpatients)} inpatients · ${formatNumber(summary.criticalPatients)} critical`
              : undefined
          }
          loading={statsLoading}
        />
        {hasBeds ? (
          <StatCard
            title="Bed occupancy"
            value={formatPercent(department.occupancyRate)}
            icon={BedDouble}
            tone={occupancyTone(department.occupancyRate)}
            description={`${formatNumber(department.occupiedBeds)} of ${formatNumber(department.totalBeds)} beds · ${formatNumber(department.availableBeds)} free`}
            footer={
              <ProgressBar
                value={department.occupiedBeds}
                max={department.totalBeds}
                variant="auto"
                size="sm"
                label="Department bed occupancy"
              />
            }
          />
        ) : (
          <StatCard
            title="Staff"
            value={formatNumber(department.staffCount)}
            icon={IdCard}
            tone="purple"
            description="Nurses, technicians and support staff"
          />
        )}
        <StatCard
          title="Appointments today"
          value={formatNumber(summary?.appointmentsToday ?? department.appointmentsToday ?? 0)}
          icon={CalendarCheck}
          tone="info"
          description={
            summary ? `${formatNumber(summary.upcomingAppointments)} upcoming` : undefined
          }
          loading={statsLoading}
        />
      </section>

      <section className="stack" aria-label="Department sections">
        <Tabs
          tabs={tabs}
          active={activeTab}
          onChange={setActiveTab}
          label="Department sections"
          idPrefix={tabsId}
        />
        <TabPanel idPrefix={tabsId} tabKey={activeTab}>
          {activeTab === DEPARTMENT_TABS.DOCTORS && (
            <DepartmentDoctorsTab department={department} />
          )}
          {activeTab === DEPARTMENT_TABS.BEDS && <DepartmentBedsTab department={department} />}
          {activeTab === DEPARTMENT_TABS.PATIENTS && (
            <DepartmentPatientsTab department={department} />
          )}
          {activeTab === DEPARTMENT_TABS.STATISTICS && (
            <DepartmentStatisticsTab
              department={department}
              charts={charts}
              loading={statsLoading}
              error={statsError}
              onRetry={reloadStats}
            />
          )}
        </TabPanel>
      </section>
    </PageContainer>
  );
};

export default DepartmentDetailsPage;
