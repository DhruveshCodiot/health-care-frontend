import { useRef } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { Save } from 'lucide-react';
import { Button, Card } from '@/components/common';
import {
  FormAlert,
  FormDatePicker,
  FormInput,
  FormPhoneInput,
  FormSelect,
} from '@/components/form';
import {
  BLOOD_GROUP_OPTIONS,
  GENDER_OPTIONS,
  PATIENT_STATUS,
  toStatusOptions,
} from '@/constants/status';
import { toInputDate } from '@/utils/formatDate';
import { patientSchema } from '../patientValidation';
import FocusFirstError from './FocusFirstError';
import FormTagInput from './FormTagInput';
import styles from './PatientForm.module.css';

const STATUS_OPTIONS = toStatusOptions(PATIENT_STATUS);
const RELATION_OPTIONS = [
  'Spouse',
  'Parent',
  'Child',
  'Sibling',
  'Guardian',
  'Friend',
  'Other',
].map((value) => ({
  value,
  label: value,
}));
const TODAY = toInputDate(new Date());

/** Department + doctor selects kept consistent: picking a doctor sets their department. */
const CareAssignmentFields = ({ careTeam }) => {
  const { values, setFieldValue } = useFormikContext();
  const doctorOptions = careTeam.getDoctorOptions(values.departmentId);

  const handleDepartmentChange = (event) => {
    const departmentId = event.target.value;
    setFieldValue('departmentId', departmentId);
    const doctor = careTeam.findDoctor(values.doctorId);
    if (doctor && doctor.departmentId !== departmentId) setFieldValue('doctorId', '');
  };

  const handleDoctorChange = (event) => {
    const doctorId = event.target.value;
    setFieldValue('doctorId', doctorId);
    const doctor = careTeam.findDoctor(doctorId);
    if (doctor?.departmentId) setFieldValue('departmentId', doctor.departmentId);
  };

  return (
    <div className="form-grid">
      <FormSelect
        name="departmentId"
        label="Department"
        required
        placeholder="Select department"
        options={careTeam.departmentOptions}
        loading={careTeam.loading}
        onChange={handleDepartmentChange}
      />
      <FormSelect
        name="doctorId"
        label="Assigned doctor"
        required
        placeholder={
          values.departmentId ? 'Select doctor' : 'Select department first or any doctor'
        }
        options={doctorOptions}
        loading={careTeam.loading}
        onChange={handleDoctorChange}
        helperText={
          careTeam.error
            ? 'Doctor list could not be loaded.'
            : `${doctorOptions.length} doctor(s) available`
        }
      />
    </div>
  );
};

/**
 * Shared add / edit patient form.
 *
 * @param {{ initialValues: object, onSubmit: Function, onCancel: () => void, submitLabel: string,
 *   careTeam: ReturnType<import("../patientHooks").useCareTeamOptions>, requireChanges?: boolean }} props
 */
const PatientForm = ({
  initialValues,
  onSubmit,
  onCancel,
  submitLabel,
  careTeam,
  requireChanges = false,
}) => {
  const formRef = useRef(null);

  return (
    <Formik initialValues={initialValues} validationSchema={patientSchema} onSubmit={onSubmit}>
      {({ isSubmitting, status, dirty }) => (
        <Form ref={formRef} noValidate className={styles.form} aria-label="Patient form">
          <FocusFirstError formRef={formRef} />

          <div className={styles.layout}>
            <div className={styles.main}>
              <Card
                framed
                title="Personal information"
                subtitle="Legal name and demographic details."
              >
                <div className="form-grid">
                  <FormInput
                    name="firstName"
                    label="First name"
                    required
                    autoComplete="given-name"
                  />
                  <FormInput
                    name="lastName"
                    label="Last name"
                    required
                    autoComplete="family-name"
                  />
                  <FormSelect
                    name="gender"
                    label="Gender"
                    required
                    placeholder="Select gender"
                    options={GENDER_OPTIONS}
                  />
                  <FormDatePicker name="dateOfBirth" label="Date of birth" required max={TODAY} />
                  <FormSelect
                    name="status"
                    label="Patient status"
                    required
                    placeholder="Select status"
                    options={STATUS_OPTIONS}
                  />
                </div>
              </Card>

              <Card
                framed
                title="Contact & address"
                subtitle="Used for appointment reminders and billing."
              >
                <div className="form-grid">
                  <FormPhoneInput name="phone" label="Phone" required />
                  <FormInput
                    name="email"
                    type="email"
                    label="Email"
                    autoComplete="email"
                    placeholder="patient@example.com"
                  />
                  <FormInput
                    name="address.street"
                    label="Street address"
                    autoComplete="street-address"
                    containerClassName="span-2"
                  />
                  <FormInput name="address.city" label="City" autoComplete="address-level2" />
                  <div className={styles.split}>
                    <FormInput name="address.state" label="State" autoComplete="address-level1" />
                    <FormInput
                      name="address.postalCode"
                      label="Postal code"
                      autoComplete="postal-code"
                    />
                  </div>
                </div>
              </Card>

              <Card
                framed
                title="Emergency contact"
                subtitle="Person to contact in case of an emergency."
              >
                <div className="form-grid">
                  <FormInput name="emergencyContact.name" label="Full name" />
                  <FormSelect
                    name="emergencyContact.relation"
                    label="Relationship"
                    placeholder="Select relationship"
                    options={RELATION_OPTIONS}
                  />
                  <FormPhoneInput name="emergencyContact.phone" label="Phone" />
                </div>
              </Card>
            </div>

            <div className={styles.side}>
              <Card framed title="Care assignment" subtitle="Primary department and doctor.">
                <CareAssignmentFields careTeam={careTeam} />
              </Card>

              <Card
                framed
                title="Medical information"
                subtitle="Shown as alerts across the patient record."
              >
                <div className={styles.stack}>
                  <FormSelect
                    name="bloodGroup"
                    label="Blood group"
                    placeholder="Unknown"
                    options={BLOOD_GROUP_OPTIONS}
                  />
                  <FormTagInput
                    name="allergies"
                    label="Allergies"
                    tone="danger"
                    placeholder="e.g. Penicillin"
                  />
                  <FormTagInput
                    name="conditions"
                    label="Chronic conditions"
                    tone="warning"
                    placeholder="e.g. Hypertension"
                  />
                </div>
              </Card>

              <Card framed title="Insurance">
                <div className={styles.stack}>
                  <FormInput
                    name="insuranceProvider"
                    label="Provider"
                    placeholder="e.g. BlueCross"
                  />
                  <FormInput
                    name="insuranceNumber"
                    label="Policy number"
                    placeholder="e.g. INS-123456"
                  />
                </div>
              </Card>
            </div>
          </div>

          <div className={styles.footer}>
            <FormAlert>{status?.error}</FormAlert>
            <div className="form-actions">
              <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                icon={Save}
                loading={isSubmitting}
                disabled={requireChanges && !dirty}
              >
                {submitLabel}
              </Button>
            </div>
          </div>
        </Form>
      )}
    </Formik>
  );
};

export default PatientForm;
