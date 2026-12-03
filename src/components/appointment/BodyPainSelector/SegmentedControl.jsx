import { useId } from 'react';
import clsx from 'clsx';
import styles from './BodyPainSelector.module.css';

/**
 * Pill-style single choice on native radios (arrow keys move between options).
 * `options: [{ value, label, count? }]`; `count` adds a small badge (e.g. selections per view).
 */
const SegmentedControl = ({ legend, value, onChange, options, name, disabled }) => {
  const fallbackName = useId();
  return (
    <fieldset className={styles.segmented} disabled={disabled}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <label key={option.value} className={clsx(styles.segment, checked && styles.segmentOn)}>
            <input
              type="radio"
              className="sr-only"
              name={name ?? fallbackName}
              value={option.value}
              checked={checked}
              onChange={() => onChange(option.value)}
            />
            {option.label}
            {option.count > 0 && (
              <span className={styles.segmentCount} aria-label={`${option.count} selected`}>
                {option.count}
              </span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
};

export default SegmentedControl;
