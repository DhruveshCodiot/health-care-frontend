import { BODY_VIEWS } from './bodyParts.config';
import SegmentedControl from './SegmentedControl';

/** Front / back switch; shows how many areas are selected on each side of the body. */
const BodyViewToggle = ({ value, onChange, counts = {}, disabled }) => (
  <SegmentedControl
    legend="Body view"
    name="body-view"
    value={value}
    onChange={onChange}
    disabled={disabled}
    options={[
      { value: BODY_VIEWS.FRONT, label: 'Front', count: counts[BODY_VIEWS.FRONT] },
      { value: BODY_VIEWS.BACK, label: 'Back', count: counts[BODY_VIEWS.BACK] },
    ]}
  />
);

export default BodyViewToggle;
