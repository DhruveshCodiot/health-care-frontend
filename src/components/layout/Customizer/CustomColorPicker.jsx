import { useEffect, useId, useState } from 'react';
import { Info } from 'lucide-react';
import Input from '@/components/common/Input';
import { normalizeHex } from '@/utils/color';
import styles from './Customizer.module.css';

/**
 * Native colour picker + hex field for a custom brand colour.
 * The hex field validates on blur / Enter; the picker applies live.
 */
const CustomColorPicker = ({ value, onChange, contrastAdjusted, theme }) => {
  const pickerId = useId();
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(null);

  useEffect(() => {
    setDraft(value);
    setError(null);
  }, [value]);

  const commitDraft = () => {
    const hex = normalizeHex(draft);
    if (!hex) {
      setError('Enter a hex colour like #2563eb');
      return;
    }
    setError(null);
    if (hex !== value) onChange(hex);
  };

  return (
    <div className={styles.customColor}>
      <div className={styles.customRow}>
        <label htmlFor={pickerId} className={styles.pickerLabel}>
          <span className="sr-only">Pick a custom colour</span>
          <input
            id={pickerId}
            type="color"
            className={styles.picker}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </label>
        <Input
          label="Hex colour"
          hideLabel
          value={draft}
          maxLength={7}
          spellCheck={false}
          className="mono"
          containerClassName={styles.hexField}
          error={error}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commitDraft();
            }
          }}
        />
      </div>
      {contrastAdjusted && (
        <p className={styles.note}>
          <Info size={14} aria-hidden="true" />
          Shade adjusted in {theme} mode so text stays readable (4.5:1 contrast).
        </p>
      )}
    </div>
  );
};

export default CustomColorPicker;
