import clsx from 'clsx';
import { BedDouble, Building2, RefreshCw, Stethoscope } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  ProgressBar,
  SearchInput,
  SkeletonCard,
  StatCard,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { formatNumber, formatPercent } from '@/utils/formatCurrency';
import { useDepartments } from '../departmentHooks';
import { occupancyTone } from '../departmentHelpers';
import DepartmentCard from '../components/DepartmentCard';
import styles from './DepartmentsPage.module.css';

const DepartmentsPage = () => {
  const {
    departments,
    total,
    summary,
    search,
    setSearch,
    initialLoading,
    refreshing,
    error,
    reload,
  } = useDepartments();
  const showError = error && total === 0;

  const renderList = () => {
    if (initialLoading) {
      return (
        <div className="grid grid-4" aria-busy="true" aria-label="Loading departments">
          {Array.from({ length: 8 }, (_, index) => (
            <SkeletonCard key={index} lines={5} height={260} />
          ))}
        </div>
      );
    }
    if (showError) {
      return (
        <ErrorState title="Unable to load departments" message={error.message} onRetry={reload} />
      );
    }
    if (departments.length === 0) {
      return (
        <EmptyState
          icon={Building2}
          title="No departments found"
          description={
            search
              ? `No departments match “${search}”.`
              : 'Departments will appear here once configured.'
          }
          action={
            search ? (
              <Button variant="outline" onClick={() => setSearch('')}>
                Clear search
              </Button>
            ) : null
          }
        />
      );
    }
    return (
      <ul className={clsx('grid grid-4', refreshing && styles.refreshing)} aria-label="Departments">
        {departments.map((department) => (
          <li key={department.id} className={styles.item}>
            <DepartmentCard department={department} />
          </li>
        ))}
      </ul>
    );
  };

  return (
    <PageContainer
      title="Departments"
      subtitle="Clinical and diagnostic units, capacity and staffing at a glance"
      actions={
        <Button
          variant="outline"
          icon={RefreshCw}
          onClick={reload}
          loading={refreshing}
          disabled={initialLoading}
        >
          Refresh
        </Button>
      }
    >
      <section className="grid grid-4" aria-label="Hospital summary">
        <StatCard
          title="Total departments"
          value={formatNumber(summary.departments)}
          icon={Building2}
          tone="primary"
          description={`${summary.inpatientDepartments} with inpatient beds`}
          loading={initialLoading}
        />
        <StatCard
          title="Total beds"
          value={formatNumber(summary.beds)}
          icon={BedDouble}
          tone="accent"
          description={`${formatNumber(summary.available)} available now`}
          loading={initialLoading}
        />
        <StatCard
          title="Bed occupancy"
          value={formatPercent(summary.occupancyRate)}
          icon={BedDouble}
          tone={occupancyTone(summary.occupancyRate)}
          description={`${formatNumber(summary.occupied)} of ${formatNumber(summary.beds)} occupied`}
          footer={
            <ProgressBar
              value={summary.occupied}
              max={summary.beds}
              variant="auto"
              size="sm"
              label="Hospital bed occupancy"
            />
          }
          loading={initialLoading}
        />
        <StatCard
          title="Doctors"
          value={formatNumber(summary.doctors)}
          icon={Stethoscope}
          tone="purple"
          description={`${formatNumber(summary.patients)} registered patients`}
          loading={initialLoading}
        />
      </section>

      <Card padding="sm">
        <div className={styles.toolbar}>
          <SearchInput
            value={search}
            onChange={setSearch}
            label="Search departments"
            placeholder="Search by name, code, head doctor or location…"
            className={styles.search}
          />
          {!initialLoading && !showError && (
            <span className="text-muted">
              Showing {departments.length} of {total} departments
            </span>
          )}
        </div>
      </Card>

      {renderList()}
    </PageContainer>
  );
};

export default DepartmentsPage;
