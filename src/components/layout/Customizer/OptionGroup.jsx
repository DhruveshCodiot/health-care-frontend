import clsx from 'clsx';
import styles from './Customizer.module.css';

/**
 * Tile-style single choice built on native radios (keyboard + screen-reader friendly).
 *
 * @param {{
 *   legend: string, name: string, value: string, onChange: (value: string) => void,
 *   options: Array<{ value: string, label: string, icon?: import('react').ComponentType<{ size?: number }>, swatch?: string }>,
 *   columns?: 2|3,
 * }} props
 */
const OptionGroup = ({ legend, name, value, onChange, options, columns = 3 }) => (
  <fieldset className={styles.group}>
    <legend className={styles.legend}>{legend}</legend>
    <div className={clsx(styles.options, styles[`columns${columns}`])}>
      {options.map(({ value: optionValue, label, icon: Icon, swatch }) => {
        const selected = optionValue === value;
        return (
          <label key={optionValue} className={clsx(styles.option, selected && styles.selected)}>
            <input
              type="radio"
              name={name}
              value={optionValue}
              checked={selected}
              onChange={() => onChange(optionValue)}
              className="sr-only"
            />
            {swatch ? (
              <span
                className={clsx(styles.swatch, selected && styles.swatchSelected)}
                style={{ '--swatch': swatch }}
                aria-hidden="true"
              />
            ) : (
              Icon && <Icon size={20} aria-hidden="true" />
            )}
            <span className={styles.optionLabel}>{label}</span>
          </label>
        );
      })}
    </div>
  </fieldset>
);

export default OptionGroup;
