import { useRef } from 'react';
import clsx from 'clsx';
import styles from './Billing.module.css';

/**
 * Single-choice segmented control (radio group semantics, arrow-key navigation).
 * @param {{ options: Array<{ value: string, label: string }>, value: string, onChange: (value: string) => void, label: string }} props
 */
const SegmentedControl = ({ options, value, onChange, label, disabled = false }) => {
  const groupRef = useRef(null);

  const handleKeyDown = (event) => {
    const index = options.findIndex((option) => option.value === value);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    groupRef.current?.querySelectorAll('[role="radio"]')[next]?.focus();
  };

  return (
    <div ref={groupRef} role="radiogroup" aria-label={label} className={styles.segmented}>
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            className={clsx(styles.segment, checked && styles.segmentActive)}
            onClick={() => onChange(option.value)}
            onKeyDown={handleKeyDown}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
};

export default SegmentedControl;
