import { memo } from 'react';
import clsx from 'clsx';
import { STATUS_META } from '@/constants/status';
import { BED_STATUS_ICON } from '../bedConstants';
import { bedTileLabel } from '../bedUtils';
import styles from './Beds.module.css';

/** A single bed on the map: colour + icon + text label, operable as a button. */
const BedTile = ({ bed, selected, onSelect }) => {
  const Icon = BED_STATUS_ICON[bed.status];
  const statusLabel = STATUS_META[bed.status]?.label ?? bed.status;

  return (
    <button
      type="button"
      className={clsx(styles.tile, styles[bed.status], selected && styles.tileSelected)}
      aria-label={bedTileLabel(bed, statusLabel)}
      aria-haspopup="dialog"
      onClick={() => onSelect(bed)}
    >
      <span className={styles.tileTop}>
        {Icon && <Icon size={15} aria-hidden="true" />}
        <span className={styles.tileNumber}>{bed.number}</span>
      </span>
      <span className={styles.tileStatus}>{statusLabel}</span>
      <span className={styles.tileDetail}>{bed.patientName ?? bed.type}</span>
    </button>
  );
};

export default memo(BedTile);
