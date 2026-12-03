import Select from '@/components/common/Select';
import styles from './PatientPortal.module.css';

/**
 * "Viewing as" patient switcher for the staff preview.
 * @param {{ options: Array<{ value: string, label: string }>, value?: string, onChange: (id: string) => void, disabled?: boolean }} props
 */
const PatientPicker = ({ options, value, onChange, disabled }) => (
  <div className={styles.picker}>
    <span className={styles.pickerLabel} aria-hidden="true">
      Viewing as
    </span>
    <Select
      label="Viewing as"
      hideLabel
      options={options}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      containerClassName={styles.pickerSelect}
    />
  </div>
);

export default PatientPicker;
