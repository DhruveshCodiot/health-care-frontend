import clsx from 'clsx';
import { Card, ProgressBar, SkeletonCard } from '@/components/common';
import { BED_STATUS } from '@/constants/status';
import styles from './Beds.module.css';

/**
 * Occupancy per ward. Each ward is a toggle that filters the bed map to that department.
 * @param {{ wards: Array, loading: boolean, selectedDepartmentId: string, onSelect: (departmentId: string) => void }} props
 */
const WardOccupancy = ({ wards = [], loading, selectedDepartmentId, onSelect }) => {
  if (loading && wards.length === 0) return <SkeletonCard lines={4} height={180} />;
  if (wards.length === 0) return null;

  return (
    <Card title="Occupancy by ward" subtitle="Select a ward to focus the bed map">
      <div className={styles.wards}>
        {wards.map((ward) => {
          const active = ward.departmentId === selectedDepartmentId;
          return (
            <button
              key={ward.wardKey}
              type="button"
              className={clsx(styles.ward, active && styles.wardActive)}
              aria-pressed={active}
              onClick={() => onSelect(active ? '' : ward.departmentId)}
            >
              <span className={styles.wardHeader}>
                <span className={styles.wardName}>{ward.ward}</span>
                <span className={styles.wardCount}>
                  {ward[BED_STATUS.OCCUPIED]}/{ward.total} occupied
                </span>
              </span>
              <ProgressBar
                value={ward.occupancyRate}
                variant="auto"
                size="sm"
                label={`${ward.ward} occupancy`}
                showValue
              />
              <span className={styles.wardMeta}>
                <span>{ward[BED_STATUS.AVAILABLE]} available</span>
                <span>{ward[BED_STATUS.RESERVED]} reserved</span>
                <span>
                  {ward[BED_STATUS.CLEANING] + ward[BED_STATUS.MAINTENANCE]} out of service
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
};

export default WardOccupancy;
