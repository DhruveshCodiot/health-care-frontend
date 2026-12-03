import { Star } from 'lucide-react';
import { formatRating } from '../doctorHelpers';
import styles from './DoctorRating.module.css';

/** Compact star rating; doctors without reviews show "New". */
const DoctorRating = ({ rating }) => {
  const value = formatRating(rating);
  if (!value) return <span className={styles.empty}>No ratings yet</span>;
  return (
    <span className={styles.rating} aria-label={`Rated ${value} out of 5`}>
      <Star size={14} aria-hidden="true" className={styles.star} />
      <span aria-hidden="true">{value}</span>
    </span>
  );
};

export default DoctorRating;
