import Select from '@/components/common/Select';
import styles from './Doctor.module.css';

/**
 * "Viewing" doctor switcher shown to staff who are not doctors themselves.
 * @param {{ options: Array<{ value: string, label: string }>, value?: string, onChange: (id: string) => void, disabled?: boolean }} props
 */
const DoctorPicker = ({ options, value, onChange, disabled }) => (
  <div className={styles.picker}>
    <span className={styles.pickerLabel} aria-hidden="true">
      Viewing
    </span>
    <Select
      label="Viewing doctor"
      hideLabel
      options={options}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      containerClassName={styles.pickerSelect}
    />
  </div>
);

export default DoctorPicker;
