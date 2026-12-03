import clsx from 'clsx';
import { Stethoscope } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton } from '@/components/common';
import { DOCTORS_PAGE_SIZE } from '../doctorConstants';
import DoctorCard from './DoctorCard';
import styles from './DoctorsGrid.module.css';

const DoctorCardSkeleton = () => (
  <div className={styles.skeleton} aria-hidden="true">
    <div className={styles.skeletonHeader}>
      <Skeleton circle height={48} />
      <div className={styles.skeletonLines}>
        <Skeleton width="70%" height={16} />
        <Skeleton width="50%" />
      </div>
    </div>
    <Skeleton width="40%" height={20} radius="999px" />
    <Skeleton height={72} radius="10px" />
    <Skeleton width="85%" />
  </div>
);

/**
 * Responsive doctor card grid (4 / 2 / 1 columns) with skeleton, refreshing, empty and error states.
 *
 * @param {{ doctors: object[], initialLoading?: boolean, refreshing?: boolean, error?: object|null, onRetry?: () => void,
 *   onEdit?: (doctor) => void, onDelete?: (doctor) => void, headIds?: string[],
 *   emptyTitle?: string, emptyDescription?: string, emptyAction?: import('react').ReactNode, skeletonCount?: number }} props
 */
const DoctorsGrid = ({
  doctors,
  initialLoading = false,
  refreshing = false,
  error = null,
  onRetry,
  onEdit,
  onDelete,
  headIds = [],
  emptyTitle = 'No doctors found',
  emptyDescription = 'Try adjusting your search or filters.',
  emptyAction,
  skeletonCount = DOCTORS_PAGE_SIZE,
}) => {
  if (initialLoading) {
    return (
      <div className={clsx('grid', styles.grid)} aria-busy="true" aria-label="Loading doctors">
        {Array.from({ length: skeletonCount }, (_, index) => (
          <DoctorCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (error && doctors.length === 0) {
    return <ErrorState title="Unable to load doctors" message={error.message} onRetry={onRetry} />;
  }

  if (doctors.length === 0) {
    return (
      <EmptyState
        icon={Stethoscope}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className={styles.wrapper} aria-busy={refreshing || undefined}>
      {refreshing && (
        <div className={styles.progress} role="progressbar" aria-label="Refreshing doctors" />
      )}
      <ul
        className={clsx('grid', styles.grid, refreshing && styles.refreshing)}
        aria-label="Doctors"
      >
        {doctors.map((doctor) => (
          <li key={doctor.id} className={styles.item}>
            <DoctorCard
              doctor={doctor}
              onEdit={onEdit}
              onDelete={onDelete}
              isHead={headIds.includes(doctor.id)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

export default DoctorsGrid;
