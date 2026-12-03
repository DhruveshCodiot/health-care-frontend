import clsx from 'clsx';
import styles from './Skeleton.module.css';

/**
 * @param {{ width?: string|number, height?: string|number, radius?: string, count?: number, circle?: boolean }} props
 */
const Skeleton = ({
  width = '100%',
  height = 14,
  radius,
  count = 1,
  circle = false,
  className,
}) => {
  const style = {
    width: circle ? height : width,
    height,
    borderRadius: circle ? '50%' : radius,
  };
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={clsx(styles.skeleton, className)}
          style={style}
          aria-hidden="true"
        />
      ))}
    </>
  );
};

/** Placeholder matching a card with a header line and body lines. */
export const SkeletonCard = ({ lines = 3, height }) => (
  <div className={styles.card} style={{ minHeight: height }} aria-busy="true" aria-label="Loading">
    <Skeleton width="40%" height={16} />
    <div className={styles.lines}>
      <Skeleton count={lines} />
    </div>
  </div>
);

export default Skeleton;
