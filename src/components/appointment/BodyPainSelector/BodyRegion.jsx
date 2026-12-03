import { memo } from 'react';
import clsx from 'clsx';
import styles from './BodyPainSelector.module.css';

/**
 * One clickable anatomical region (an SVG path). Behaves as a checkbox for assistive tech:
 * Space / Enter toggle it, and it reports its checked state and anatomical name.
 *
 * @param {{ code: string, d: string, label: string, selected: boolean, readOnly?: boolean,
 *   onToggle?: (code: string) => void, onHover?: (code: string|null, event?: Event) => void }} props
 */
const BodyRegion = ({ code, d, label, selected, readOnly = false, onToggle, onHover }) => {
  if (readOnly) {
    return (
      <path
        d={d}
        data-region={code}
        className={clsx(styles.region, styles.regionStatic, selected && styles.regionSelected)}
      >
        <title>{label}</title>
      </path>
    );
  }

  const toggle = () => onToggle?.(code);

  return (
    <path
      d={d}
      data-region={code}
      role="checkbox"
      aria-checked={selected}
      aria-label={label}
      tabIndex={0}
      className={clsx(styles.region, selected && styles.regionSelected)}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          toggle();
        }
      }}
      onPointerEnter={(event) => onHover?.(code, event)}
      onPointerMove={(event) => onHover?.(code, event)}
      onPointerLeave={() => onHover?.(null)}
      onFocus={(event) => onHover?.(code, event)}
      onBlur={() => onHover?.(null)}
    >
      <title>{label}</title>
    </path>
  );
};

export default memo(BodyRegion);
