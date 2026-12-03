import { Form, Formik } from 'formik';
import { Save } from 'lucide-react';
import { Button, Card } from '@/components/common';
import {
  FormAlert,
  FormInput,
  FormPhoneInput,
  FormRadio,
  FormSelect,
  FormTextarea,
} from '@/components/form';
import { GENDER_OPTIONS } from '@/constants/status';
import { doctorSchema } from '@/validations/doctorValidation';
import { DOCTOR_STATUS_OPTIONS, SPECIALIZATION_OPTIONS } from '../doctorConstants';
import DoctorScheduleFields from './DoctorScheduleFields';
import styles from './DoctorForm.module.css';

/**
 * Add / edit doctor form. Pure presentation: values, submit and cancel come from `useDoctorForm`.
 *
 * @param {{ initialValues: object, onSubmit: (values, helpers) => Promise<void>, onCancel: () => void,
 *   submitLabel: string, departmentOptions: Array<{ value: string, label: string }>, departmentsLoading?: boolean }} props
 */
const DoctorForm = ({
  initialValues,
  onSubmit,
  onCancel,
  submitLabel,
  departmentOptions,
  departmentsLoading,
}) => (
  <Formik initialValues={initialValues} validationSchema={doctorSchema} onSubmit={onSubmit}>
    {({ isSubmitting, status }) => (
      <Form noValidate className="stack" aria-label="Doctor details">
        <Card
          framed
          title="Personal information"
          subtitle="Contact details used for scheduling and notifications."
        >
          <div className="form-grid">
            <FormInput
              name="firstName"
              label="First name"
              required
              autoComplete="given-name"
              placeholder="e.g. Sarah"
            />
            <FormInput
              name="lastName"
              label="Last name"
              required
              autoComplete="family-name"
              placeholder="e.g. Johnson"
            />
            <FormInput
              name="email"
              type="email"
              label="Email"
              required
              autoComplete="email"
              placeholder="name@medicare.example.com"
            />
            <FormPhoneInput name="phone" label="Phone" required />
            <div className="span-2">
              <FormRadio name="gender" label="Gender" options={GENDER_OPTIONS} required />
            </div>
          </div>
        </Card>

        <Card
          framed
          title="Professional details"
          subtitle="Shown on the doctor profile and appointment booking."
        >
          <div className="form-grid">
            <FormSelect
              name="departmentId"
              label="Department"
              required
              options={departmentOptions}
              loading={departmentsLoading}
              placeholder="Select department"
            />
            <FormSelect
              name="specialization"
              label="Specialization"
              required
              options={SPECIALIZATION_OPTIONS}
              placeholder="Select specialization"
            />
            <FormInput
              name="qualification"
              label="Qualification"
              required
              placeholder="e.g. MBBS, MD"
            />
            <FormInput
              name="experience"
              type="number"
              inputMode="numeric"
              min={0}
              max={60}
              label="Experience (years)"
              required
              placeholder="0"
            />
            <FormInput
              name="consultationFee"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              label="Consultation fee (USD)"
              required
              placeholder="150"
            />
            <FormSelect
              name="status"
              label="Status"
              required
              options={DOCTOR_STATUS_OPTIONS}
              placeholder="Select status"
            />
            <FormInput
              name="room"
              label="Consultation room"
              placeholder="e.g. CAR-214"
              helperText="Optional"
            />
          </div>
        </Card>

        <Card framed title="Weekly schedule">
          <DoctorScheduleFields />
        </Card>

        <Card
          framed
          title="Biography"
          subtitle="A short introduction displayed to staff and patients."
        >
          <FormTextarea
            name="bio"
            label="Bio"
            rows={4}
            maxLength={1000}
            placeholder="Areas of expertise, research interests…"
          />
        </Card>

        <div className={styles.footer}>
          <FormAlert>{status?.error}</FormAlert>
          <div className="form-actions">
            <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={isSubmitting}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </Form>
    )}
  </Formik>
);

export default DoctorForm;
