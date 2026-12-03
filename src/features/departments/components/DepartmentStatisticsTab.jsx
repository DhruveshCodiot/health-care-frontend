import { BarChart3, BedDouble } from 'lucide-react';
import { AreaChart, BarChart, DonutChart } from '@/components/charts';
import { Card, EmptyState, ErrorState, SkeletonCard } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';
import { formatMonth } from '../departmentHelpers';
import styles from './DepartmentTabs.module.css';

const APPOINTMENT_SERIES = [{ key: 'count', label: 'Appointments' }];

/** Statistics tab: 12-month activity, bed status, appointment mix and patient status. */
const DepartmentStatisticsTab = ({ department, charts, loading, error, onRetry }) => {
  if (loading) {
    return (
      <div className={styles.chartsGrid} aria-busy="true" aria-label="Loading statistics">
        <div className={styles.wide}>
          <SkeletonCard lines={8} height={360} />
        </div>
        <SkeletonCard lines={6} height={300} />
        <SkeletonCard lines={6} height={300} />
      </div>
    );
  }

  if (error || !charts) {
    return (
      <ErrorState title="Unable to load statistics" message={error?.message} onRetry={onRetry} />
    );
  }

  return (
    <div className={styles.chartsGrid}>
      <Card
        className={styles.wide}
        title={charts.hasBeds ? 'Admissions & discharges' : 'Outpatient visits'}
        subtitle="Last 12 months"
      >
        <AreaChart
          data={charts.activity}
          xKey="month"
          series={charts.activitySeries}
          xFormatter={formatMonth}
          valueFormatter={formatNumber}
          height={300}
          ariaLabel={`${department.name} monthly ${charts.hasBeds ? 'admissions and discharges' : 'outpatient visits'}`}
        />
      </Card>

      <Card title="Bed status" subtitle="Current occupancy breakdown">
        {charts.hasBeds ? (
          <DonutChart
            data={charts.bedStatus}
            centerLabel="beds"
            valueFormatter={formatNumber}
            ariaLabel={`${department.name} beds by status`}
          />
        ) : (
          <EmptyState
            compact
            icon={BedDouble}
            title="No inpatient beds"
            description="This department provides outpatient and diagnostic services."
          />
        )}
      </Card>

      <Card
        title="Appointments by type"
        subtitle={`${formatNumber(charts.totalAppointments)} appointments on record`}
      >
        {charts.appointmentsByType.length > 0 ? (
          <BarChart
            data={charts.appointmentsByType}
            xKey="type"
            series={APPOINTMENT_SERIES}
            layout="vertical"
            valueFormatter={formatNumber}
            height={260}
            ariaLabel={`${department.name} appointments by type`}
          />
        ) : (
          <EmptyState compact icon={BarChart3} title="No appointments yet" />
        )}
      </Card>

      <Card title="Appointment outcomes" subtitle="All appointments by status">
        {charts.appointmentsByStatus.length > 0 ? (
          <DonutChart
            data={charts.appointmentsByStatus}
            centerLabel="appointments"
            valueFormatter={formatNumber}
            ariaLabel={`${department.name} appointments by status`}
          />
        ) : (
          <EmptyState compact icon={BarChart3} title="No appointments yet" />
        )}
      </Card>

      <Card title="Patients by status" subtitle="Registered department patients">
        {charts.patientsByStatus.length > 0 ? (
          <DonutChart
            data={charts.patientsByStatus}
            centerLabel="patients"
            valueFormatter={formatNumber}
            ariaLabel={`${department.name} patients by status`}
          />
        ) : (
          <EmptyState compact icon={BarChart3} title="No patients yet" />
        )}
      </Card>
    </div>
  );
};

export default DepartmentStatisticsTab;
