import { useState } from 'react';
import { useField, useFormikContext } from 'formik';
import clsx from 'clsx';
import { AnatomyPainSelector } from '@/components/appointment/AnatomyPainMap';
import { BODY_GENDERS } from '@/components/appointment/BodyPainSelector/bodyParts.config';
import { QUICK_REGIONS } from '../templateConstants';
import { defaultRegionView, regionCodes } from '../templateHelpers';
import styles from './Templates.module.css';

/**
 * "Where it applies": the body regions a template covers, picked on the same body map (and
 * with the same region codes) as the appointment pain map - so a complaint tapped at intake
 * and a template's regions line up. Multi-select; the quick picks toggle the common regions.
 * Formik field `regions`: `[{ code, view }]`.
 */
const RegionField = ({ name = 'regions' }) => {
  const { isSubmitting, submitCount } = useFormikContext();
  const [field, meta, helpers] = useField(name);
  // The figure is only a drawing aid: region codes are the same on both.
  const [gender, setGender] = useState(BODY_GENDERS.MALE);
  const regions = field.value ?? [];
  const selected = regionCodes(regions);
  const error =
    (meta.touched || submitCount > 0) && typeof meta.error === 'string' ? meta.error : undefined;

  const change = (next) => {
    helpers.setValue(next);
    helpers.setTouched(true, false);
  };
  const toggle = (code) =>
    change(
      selected.has(code)
        ? regions.filter((region) => region.code !== code)
        : [...regions, { code, view: defaultRegionView(code) }],
    );

  return (
    <AnatomyPainSelector
      value={regions}
      onChange={change}
      gender={gender}
      onGenderChange={setGender}
      error={error}
      disabled={isSubmitting}
      legendLabel="Covered"
      hint="Tap every region this template covers, on the front or the back. Tap again to remove it."
      selectedTitle="Regions covered"
      emptyText="No regions yet. Tap the body map or use a quick pick."
    >
      <div className={styles.quick}>
        <span className={styles.quickTitle} id="template-quick-regions">
          Quick picks
        </span>
        <ul className={styles.quickList} aria-labelledby="template-quick-regions">
          {QUICK_REGIONS.map(({ code, label }) => (
            <li key={code}>
              <button
                type="button"
                className={clsx(styles.quickChip, selected.has(code) && styles.quickChipOn)}
                aria-pressed={selected.has(code)}
                onClick={() => toggle(code)}
                disabled={isSubmitting}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </AnatomyPainSelector>
  );
};

export default RegionField;
