import { useCallback, useEffect, useMemo } from 'react';
import { CalendarPlus, RefreshCw } from 'lucide-react';
import Button from '@/components/common/Button';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import ErrorState from '@/components/common/ErrorState';
import { SkeletonCard } from '@/components/common/Skeleton';
import StatCard from '@/components/common/StatCard';
import PageContainer from '@/components/layout/PageContainer';
import { DESIGNS } from '@/config/theme.config';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { useAppearance } from '@/hooks/useAppearance';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { formatTime } from '@/utils/formatDate';
import { useDashboard, useCancelAppointment } from '../dashboardHooks';
import { buildKpiCards } from '../dashboardSelectors';
import AdmissionsChart from '../components/AdmissionsChart';
import BedOccupancy from '../components/BedOccupancy';
import BillingSummary from '../components/BillingSummary';
import DashboardHero from '../components/DashboardHero';
import RecentActivity from '../components/RecentActivity';
import UpcomingAppointments from '../components/UpcomingAppointments';
import styles from '../components/Dashboard.module.css';

const DashboardSkeleton = () => (
  <>
    <div className="grid grid-4">
      {Array.from({ length: 4 }, (_, index) => (
        <SkeletonCard key={index} lines={2} />
      ))}
    </div>
    <div className={styles.split}>
      <SkeletonCard lines={10} />
      <SkeletonCard lines={10} />
    </div>
  </>
);

/** Headline figures repeated in the Studio welcome banner. */
const HERO_KPIS = ['admissionsToday', 'appointmentsToday', 'availableBeds'];

const DashboardPage = () => {
  const {
    overview,
    loading,
    refreshing,
    error,
    lastUpdated,
    admissionsTrend,
    admissionsRange,
    admissionsLoading,
    admissionsError,
    loadDashboard,
    changeAdmissionsRange,
  } = useDashboard();
  const { can } = usePermission();
  const { appearance } = useAppearance();
  // The stipple welcome banner belongs to the Studio and Glass designs.
  const showHero = appearance.design !== DESIGNS.CLASSIC;
  const cancelModal = useModal();
  const { cancelAppointment, cancelling } = useCancelAppointment();

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = useMemo(() => buildKpiCards(overview?.stats), [overview?.stats]);
  const heroHighlights = useMemo(
    () =>
      kpis
        .filter(({ key }) => HERO_KPIS.includes(key))
        .map(({ title, value }) => ({ label: title, value })),
    [kpis],
  );

  const handleConfirmCancel = useCallback(async () => {
    const done = await cancelAppointment(cancelModal.data);
    if (done) {
      cancelModal.close();
      loadDashboard();
    }
  }, [cancelAppointment, cancelModal, loadDashboard]);

  const actions = (
    <>
      {lastUpdated && <span className={styles.updated}>Updated {formatTime(lastUpdated)}</span>}
      <Button variant="outline" icon={RefreshCw} onClick={loadDashboard} loading={refreshing}>
        Refresh
      </Button>
      {can(PERMISSIONS.APPOINTMENTS_WRITE) && (
        <Button icon={CalendarPlus} to={ROUTES.APPOINTMENT_NEW}>
          New Appointment
        </Button>
      )}
    </>
  );

  return (
    <PageContainer
      title="Hospital Overview"
      subtitle="Live snapshot of admissions, capacity, appointments and activity"
      documentTitle="Dashboard"
      actions={actions}
    >
      {loading && <DashboardSkeleton />}

      {!loading && error && !overview && (
        <ErrorState
          title="Unable to load the dashboard"
          message={error.message}
          onRetry={loadDashboard}
        />
      )}

      {overview && (
        <>
          {showHero && <DashboardHero highlights={heroHighlights} />}

          <section className="grid grid-4" aria-label="Key metrics">
            {kpis.map(({ key, ...card }) => (
              <StatCard key={key} {...card} />
            ))}
          </section>

          <div className={styles.split}>
            <AdmissionsChart
              data={admissionsTrend}
              range={admissionsRange}
              loading={admissionsLoading}
              error={admissionsError}
              onRangeChange={changeAdmissionsRange}
            />
            <BedOccupancy wards={overview.bedOccupancy} />
          </div>

          <div className={styles.split}>
            <UpcomingAppointments
              appointments={overview.upcomingAppointments}
              loading={refreshing}
              onCancel={cancelModal.open}
            />
            <RecentActivity items={overview.recentActivity} />
          </div>

          <BillingSummary summary={overview.billingSummary} />
        </>
      )}

      <ConfirmDialog
        open={cancelModal.isOpen}
        title="Cancel appointment?"
        message={
          cancelModal.data
            ? `${cancelModal.data.patientName} with ${cancelModal.data.doctorName} at ${formatTime(cancelModal.data.date)} will be cancelled.`
            : undefined
        }
        confirmLabel="Cancel appointment"
        cancelLabel="Keep"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={cancelModal.close}
      />
    </PageContainer>
  );
};

export default DashboardPage;
