import { FormSelect, FormTextarea, useFormField } from '@/components/form';
import SegmentedControl from './SegmentedControl';
import {
  PAIN_DURATION_OPTIONS,
  PAIN_SEVERITY_OPTIONS,
  PAIN_TYPE_OPTIONS,
} from './bodyParts.config';
import styles from './BodyPainSelector.module.css';

const SeverityField = ({ name }) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  return (
    <div className={styles.severity}>
      <span className={styles.fieldLabel} aria-hidden="true">
        Pain severity
      </span>
      <SegmentedControl
        legend="Pain severity"
        name={name}
        value={field.value}
        onChange={(value) => helpers.setValue(value)}
        options={PAIN_SEVERITY_OPTIONS}
        disabled={isSubmitting}
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

/**
 * Formik fields describing the pain: free-text description, severity, duration and type.
 * Field names are configurable so the block can be reused outside appointments.
 */
const PainDetails = ({
  names = {
    description: 'painDescription',
    severity: 'painSeverity',
    duration: 'painDuration',
    type: 'painType',
  },
}) => (
  <div className="form-grid">
    <div className="span-2">
      <FormTextarea
        name={names.description}
        label="Describe Your Pain / Symptoms"
        rows={4}
        maxLength={1000}
        placeholder="Enter additional details about the patient's pain, discomfort, or symptoms..."
      />
    </div>
    <div className="span-2">
      <SeverityField name={names.severity} />
    </div>
    <FormSelect
      name={names.duration}
      label="Pain duration"
      placeholder="How long has it lasted?"
      options={PAIN_DURATION_OPTIONS}
    />
    <FormSelect
      name={names.type}
      label="Pain type"
      placeholder="What does it feel like?"
      options={PAIN_TYPE_OPTIONS}
    />
  </div>
);

export default PainDetails;
