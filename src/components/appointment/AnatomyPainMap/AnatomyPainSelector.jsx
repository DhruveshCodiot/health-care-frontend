import { useMemo } from 'react';
import { Eraser } from 'lucide-react';
import Button from '@/components/common/Button';
import GenderSelector from '../BodyPainSelector/GenderSelector';
import SelectedPainAreas from '../BodyPainSelector/SelectedPainAreas';
import {
  BODY_GENDERS,
  BODY_VIEWS,
  MAX_PAIN_AREAS,
  isBodyPartCode,
} from '../BodyPainSelector/bodyParts.config';
import AnatomyFigure from './AnatomyFigure';
import styles from './AnatomyPainMap.module.css';

/**
 * Anatomy body map: front and back of a male or female figure side by side. Same value shape,
 * region codes and props as the classic `BodyPainSelector`, so either can be used for the same
 * form field. Codes are gender-neutral, so switching the figure keeps every selection.
 *
 * - `value`: `[{ code, view }]` - one entry per region code; `view` is the figure it was
 *   picked on.
 * - Tapping a selected region (on either figure) or a chip's × removes it.
 *
 * @param {{ value: Array<{code: string, view: string}>, onChange: (next: Array) => void,
 *   gender?: string, onGenderChange?: (gender: string) => void, error?: string,
 *   disabled?: boolean, hint?: string, legendLabel?: string, selectedTitle?: string,
 *   emptyText?: string, children?: import('react').ReactNode }} props
 *
 * `hint`, `legendLabel`, `selectedTitle` and `emptyText` reword the map for uses other than
 * pain (e.g. the regions a care template covers); `children` render under the chips.
 */
const AnatomyPainSelector = ({
  value = [],
  onChange,
  gender = BODY_GENDERS.MALE,
  onGenderChange,
  error,
  disabled = false,
  hint = 'Tap every place that hurts, on the front or the back. Tap again to remove it.',
  legendLabel = 'Pain',
  selectedTitle,
  emptyText,
  children,
}) => {
  // Unknown codes (e.g. from an older record) are ignored rather than breaking the map.
  const areas = useMemo(() => value.filter((area) => isBodyPartCode(area.code)), [value]);
  const selectedCodes = useMemo(() => new Set(areas.map((area) => area.code)), [areas]);
  const limitReached = areas.length >= MAX_PAIN_AREAS;

  const toggle = (code, view) => {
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
      <div className={styles.stage}>
        {onGenderChange && (
          <GenderSelector value={gender} onChange={onGenderChange} disabled={disabled} />
        )}
        <div className={styles.figures}>
          {[BODY_VIEWS.FRONT, BODY_VIEWS.BACK].map((view) => (
            <AnatomyFigure
              key={`${gender}-${view}`}
              gender={gender}
              view={view}
              selectedCodes={selectedCodes}
              onToggle={toggle}
              readOnly={disabled}
            />
          ))}
        </div>
        <ul className={styles.legend} aria-hidden="true">
          <li>
            <span className={styles.swatchSelected} />
            {legendLabel}
          </li>
          <li>
            <span className={styles.swatchHover} />
            Tap to select
          </li>
        </ul>
      </div>

      <div className={styles.sideColumn}>
        <p className={styles.hint}>
          {limitReached ? `Up to ${MAX_PAIN_AREAS} areas can be recorded.` : hint}
        </p>

        <SelectedPainAreas
          areas={areas}
          onRemove={disabled ? undefined : remove}
          {...(selectedTitle ? { title: selectedTitle } : {})}
          {...(emptyText ? { emptyText } : {})}
        />

        {children}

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

export default AnatomyPainSelector;
