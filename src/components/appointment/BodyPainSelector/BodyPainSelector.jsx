import { useMemo, useState } from 'react';
import { Eraser } from 'lucide-react';
import Button from '@/components/common/Button';
import BodyDiagram from './BodyDiagram';
import BodyViewToggle from './BodyViewToggle';
import GenderSelector from './GenderSelector';
import SelectedPainAreas from './SelectedPainAreas';
import { BODY_GENDERS, BODY_VIEWS, MAX_PAIN_AREAS, isBodyPartCode } from './bodyParts.config';
import styles from './BodyPainSelector.module.css';

/**
 * Interactive body map for recording where a patient has pain (controlled component).
 *
 * - `value`: `[{ code, view }]` - one entry per region code (no duplicates). `view` records
 *   which side of the body it was picked on.
 * - `gender` / `onGenderChange`: which figure to draw. Codes are gender-neutral, so switching
 *   keeps every selection.
 * - Clicking a selected region (or a chip's ×) removes it.
 *
 * @param {{ value: Array<{code: string, view: string}>, onChange: (next: Array) => void,
 *   gender?: string, onGenderChange?: (gender: string) => void, error?: string,
 *   disabled?: boolean, initialView?: string }} props
 */
const BodyPainSelector = ({
  value = [],
  onChange,
  gender = BODY_GENDERS.MALE,
  onGenderChange,
  error,
  disabled = false,
  initialView = BODY_VIEWS.FRONT,
}) => {
  const [view, setView] = useState(initialView);
  // Unknown codes (e.g. from an older record) are ignored rather than breaking the map.
  const areas = useMemo(() => value.filter((area) => isBodyPartCode(area.code)), [value]);
  const selectedCodes = useMemo(() => new Set(areas.map((area) => area.code)), [areas]);
  const counts = useMemo(
    () =>
      areas.reduce((total, area) => ({ ...total, [area.view]: (total[area.view] ?? 0) + 1 }), {}),
    [areas],
  );
  const limitReached = areas.length >= MAX_PAIN_AREAS;

  const toggle = (code) => {
    if (disabled) return;
    if (selectedCodes.has(code)) {
      onChange(areas.filter((area) => area.code !== code));
    } else if (!limitReached) {
      onChange([...areas, { code, view }]);
    }
  };

  const remove = (code) => onChange(areas.filter((area) => area.code !== code));

  return (
    <div className={styles.selector}>
      <div className={styles.figureColumn}>
        <BodyDiagram
          key={`${gender}-${view}`}
          gender={gender}
          view={view}
          selectedCodes={selectedCodes}
          onToggle={toggle}
          readOnly={disabled}
        />
      </div>

      <div className={styles.sideColumn}>
        <div className={styles.toolbar}>
          {onGenderChange && (
            <GenderSelector value={gender} onChange={onGenderChange} disabled={disabled} />
          )}
          <BodyViewToggle value={view} onChange={setView} counts={counts} disabled={disabled} />
        </div>

        <p className={styles.hint}>
          {limitReached
            ? `Up to ${MAX_PAIN_AREAS} areas can be recorded.`
            : 'Tap where it hurts — more than one place is fine. Tap again to remove. Hover a region to see its name.'}
        </p>

        <SelectedPainAreas areas={areas} onRemove={disabled ? undefined : remove} />

        {areas.length > 1 && !disabled && (
          <Button variant="ghost" size="sm" icon={Eraser} onClick={() => onChange([])}>
            Clear all
          </Button>
        )}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};

export default BodyPainSelector;
