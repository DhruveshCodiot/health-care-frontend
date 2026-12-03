import { useId } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarCheck, DollarSign, Pencil, Star, Trash2, Users } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Skeleton,
  SkeletonCard,
  StatCard,
  TabPanel,
  Tabs,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';
import {
  useDoctorDetails,
  useDoctorPermissions,
  useDoctorSchedule,
  useDoctorTab,
  useUpcomingDoctorAppointments,
} from '../doctorHooks';
import { DOCTOR_TABS } from '../doctorConstants';
import { formatRating } from '../doctorHelpers';
import DoctorAppointmentsTab from '../components/DoctorAppointmentsTab';
import DoctorOverview from '../components/DoctorOverview';
import DoctorPatientsTab from '../components/DoctorPatientsTab';
import DoctorProfileHeader from '../components/DoctorProfileHeader';
import DoctorSchedule from '../components/DoctorSchedule';
import styles from './DoctorDetailsPage.module.css';

const TABS = [
  { key: DOCTOR_TABS.OVERVIEW, label: 'Overview' },
  { key: DOCTOR_TABS.SCHEDULE, label: 'Schedule' },
  { key: DOCTOR_TABS.APPOINTMENTS, label: 'Appointments' },
  { key: DOCTOR_TABS.PATIENTS, label: 'Patients' },
];

const NOT_FOUND_MESSAGE = 'This doctor may have been removed, or the link is incorrect.';

const OverviewPanel = ({ doctor }) => {
  const upcoming = useUpcomingDoctorAppointments(doctor.id);
  return <DoctorOverview doctor={doctor} upcoming={upcoming} />;
};

const SchedulePanel = ({ doctor }) => {
  const schedule = useDoctorSchedule(doctor.id, doctor.status);
  return (
    <DoctorSchedule
      rows={schedule.rows}
      week={schedule.week}
      weeklyHours={schedule.weeklyHours}
      workingDays={schedule.workingDays}
      loading={schedule.loading}
      error={schedule.error}
      onRetry={schedule.reload}
    />
  );
};

const DetailsSkeleton = () => (
  <div className="stack" aria-busy="true" aria-label="Loading doctor">
    <Card>
      <div className={styles.skeletonHeader}>
        <Skeleton circle height={72} />
        <div className={styles.skeletonLines}>
          <Skeleton width="30%" height={22} />
          <Skeleton width="45%" />
          <Skeleton width="70%" />
        </div>
      </div>
    </Card>
    <div className="grid grid-4">
      {Array.from({ length: 4 }, (_, index) => (
        <StatCard key={index} title="" value="" loading />
      ))}
    </div>
    <SkeletonCard lines={6} />
  </div>
);

const DoctorDetailsPage = () => {
  const { id } = useParams();
  const tabsId = useId();
  const { doctor, loading, error, reload, deletion } = useDoctorDetails(id);
  const { canWrite, canDelete } = useDoctorPermissions();
  const [activeTab, setActiveTab] = useDoctorTab();

  if (loading) {
    return (
      <PageContainer title="Doctor Profile">
        <DetailsSkeleton />
      </PageContainer>
    );
  }

  if (error || !doctor) {
    const notFound = error?.status === 404;
    return (
      <PageContainer title="Doctor Profile">
        <ErrorState
          title={notFound ? 'Doctor not found' : 'Unable to load doctor'}
          message={notFound ? NOT_FOUND_MESSAGE : error?.message}
          onRetry={notFound ? undefined : reload}
          action={
            <Button variant="ghost" size="sm" to={ROUTES.DOCTORS}>
              Back to doctors
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const headerActions =
    canWrite || canDelete ? (
      <>
        {canWrite && (
          <Button
            variant="outline"
            icon={Pencil}
            to={buildPath(ROUTES.DOCTOR_EDIT, { id: doctor.id })}
          >
            Edit
          </Button>
        )}
        {canDelete && (
          <Button variant="danger" icon={Trash2} onClick={() => deletion.dialog.open(doctor)}>
            Delete
          </Button>
        )}
      </>
    ) : null;

  return (
    <PageContainer title="Doctor Profile" documentTitle={doctor.name}>
      <DoctorProfileHeader doctor={doctor} actions={headerActions} />

      <div className="grid grid-4">
        <StatCard
          title="Lifetime patients"
          value={formatNumber(doctor.patientsCount ?? 0)}
          icon={Users}
          tone="primary"
          description="Treated since joining"
        />
        <StatCard
          title="Today's appointments"
          value={formatNumber(doctor.appointmentsToday ?? 0)}
          icon={CalendarCheck}
          tone="accent"
          description={`${formatNumber(doctor.upcomingAppointments ?? 0)} upcoming`}
        />
        <StatCard
          title="Patient rating"
          value={formatRating(doctor.rating) ?? '—'}
          icon={Star}
          tone="warning"
          description={doctor.rating ? 'Out of 5.0' : 'No ratings yet'}
        />
        <StatCard
          title="Consultation fee"
          value={formatCurrency(doctor.consultationFee)}
          icon={DollarSign}
          tone="success"
          description="Per visit"
        />
      </div>

      <section className="stack" aria-label="Doctor sections">
        <Tabs
          tabs={TABS}
          active={activeTab}
          onChange={setActiveTab}
          label="Doctor sections"
          idPrefix={tabsId}
        />
        <TabPanel idPrefix={tabsId} tabKey={activeTab}>
          {activeTab === DOCTOR_TABS.OVERVIEW && <OverviewPanel doctor={doctor} />}
          {activeTab === DOCTOR_TABS.SCHEDULE && <SchedulePanel doctor={doctor} />}
          {activeTab === DOCTOR_TABS.APPOINTMENTS && <DoctorAppointmentsTab doctorId={doctor.id} />}
          {activeTab === DOCTOR_TABS.PATIENTS && <DoctorPatientsTab doctorId={doctor.id} />}
        </TabPanel>
      </section>

      <ConfirmDialog
        open={deletion.dialog.isOpen}
        title={MESSAGES.CONFIRM_DELETE_TITLE(doctor.name)}
        message={`${MESSAGES.CONFIRM_DELETE_MESSAGE} Their schedule and profile will be removed.`}
        loading={deletion.deleting}
        onConfirm={deletion.confirm}
        onCancel={deletion.dialog.close}
      />
    </PageContainer>
  );
};

export default DoctorDetailsPage;
