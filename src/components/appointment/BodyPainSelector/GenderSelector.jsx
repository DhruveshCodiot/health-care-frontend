import { BODY_GENDERS } from './bodyParts.config';
import SegmentedControl from './SegmentedControl';

const OPTIONS = [
  { value: BODY_GENDERS.MALE, label: 'Male' },
  { value: BODY_GENDERS.FEMALE, label: 'Female' },
];

/** Which body figure to draw. Selections are gender-neutral and survive a switch. */
const GenderSelector = ({ value, onChange, disabled }) => (
  <SegmentedControl
    legend="Body figure"
    name="body-gender"
    value={value}
    onChange={onChange}
    options={OPTIONS}
    disabled={disabled}
  />
);

export default GenderSelector;
