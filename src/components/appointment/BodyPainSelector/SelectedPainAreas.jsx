import { X } from 'lucide-react';
import { formatBodyPart, sortPainAreas } from './bodyParts.config';
import styles from './BodyPainSelector.module.css';

/**
 * Selected areas as removable chips (head-to-toe order). Without `onRemove` the chips are
 * read-only (details / review screens).
 */
const SelectedPainAreas = ({
  areas = [],
  onRemove,
  title = 'Selected pain areas',
  emptyText = 'No areas selected yet. Tap where it hurts — more than one place is fine.',
}) => {
  const sorted = sortPainAreas(areas);
  return (
    <section className={styles.selected} aria-live="polite">
      <h3 className={styles.selectedTitle}>
        {title}
        {sorted.length > 0 && <span className={styles.selectedCount}>{sorted.length}</span>}
      </h3>
      {sorted.length === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <ul className={styles.chips}>
          {sorted.map(({ code, view }) => (
            <li key={code} className={styles.chip}>
              <span>{formatBodyPart(code)}</span>
              {view === 'back' && <span className={styles.chipView}>back</span>}
              {onRemove && (
                <button
                  type="button"
                  className={styles.chipRemove}
                  onClick={() => onRemove(code)}
                  aria-label={`Remove ${formatBodyPart(code)}`}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default SelectedPainAreas;
