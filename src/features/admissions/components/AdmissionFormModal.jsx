import { useMemo } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { UserPlus } from 'lucide-react';
import { Button, ErrorState, Modal, Skeleton } from '@/components/common';
import { FormAlert, FormDatePicker, FormInput, FormSelect, FormTextarea } from '@/components/form';
import { applyApiErrorsToForm } from '@/utils/error';
import { admissionSchema, bedAssignmentSchema } from '@/validations/admissionValidation';
import { ADMISSION_MESSAGES, ADMISSION_TYPE, ADMISSION_TYPE_OPTIONS } from '../admissionConstants';
import { useAdmissionLookups, useAvailableBeds } from '../admissionHooks';
import {
  bedOptionLabel,
  doctorsForDepartment,
  patientOptionLabel,
  toInputDateTime,
  toOptions,
} from '../admissionUtils';
import styles from './Admissions.module.css';

const PlacementFields = ({ departments }) => {
  const { values, setFieldValue } = useFormikContext();
  const { beds, loading, error } = useAvailableBeds(values.departmentId);
  const departmentOptions = useMemo(() => toOptions(departments), [departments]);
  const bedOptions = useMemo(() => toOptions(beds, bedOptionLabel), [beds]);

  const bedHelper = error
    ? ADMISSION_MESSAGES.BEDS_FAILED
    : values.departmentId && !loading && beds.length === 0
      ? ADMISSION_MESSAGES.NO_BEDS
      : 'Only free beds in the selected department are listed.';

  return (
    <>
      <FormSelect
        name="departmentId"
        label="Department"
        required
        placeholder="Select department"
        options={departmentOptions}
        onChange={(event) => {
          setFieldValue('departmentId', event.target.value);
          setFieldValue('bedId', '');
        }}
      />
      <FormSelect
        name="bedId"
        label="Bed"
        required
        placeholder={values.departmentId ? 'Select bed' : 'Select a department first'}
        options={bedOptions}
        loading={loading}
        disabled={!values.departmentId}
        helperText={bedHelper}
      />
    </>
  );
};

const DoctorField = ({ doctors }) => {
  const { values } = useFormikContext();
  const options = useMemo(
    () =>
      toOptions(
        doctorsForDepartment(doctors, values.departmentId),
        (doctor) => `${doctor.name} · ${doctor.specialization}`,
      ),
    [doctors, values.departmentId],
  );
  return (
    <FormSelect
      name="doctorId"
      label="Attending doctor"
      required
      placeholder="Select doctor"
      options={options}
    />
  );
};

const FormSkeleton = () => (
  <div className={styles.loading} aria-busy="true" aria-label="Loading form">
    <Skeleton height={38} count={1} />
    <Skeleton height={38} count={1} />
    <Skeleton height={80} count={1} />
  </div>
);

/**
 * New admission form. With `bed`, the department and bed are fixed (assignment from the bed map).
 * `onSubmit(values)` performs the request and rejects with an AppError on failure.
 *
 * @param {{ open: boolean, onClose: () => void, onSubmit: (values: object) => Promise<any>, bed?: object }} props
 */
const AdmissionFormModal = ({ open, onClose, onSubmit, bed }) => {
  const lookups = useAdmissionLookups();
  const assigning = Boolean(bed);

  const initialValues = useMemo(
    () => ({
      patientId: '',
      departmentId: bed?.departmentId ?? '',
      bedId: bed?.id ?? '',
      doctorId: '',
      admissionType: ADMISSION_TYPE.ELECTIVE,
      admittedAt: toInputDateTime(),
      reason: '',
      diagnosis: '',
    }),
    [bed],
  );
  const patientOptions = useMemo(
    () => toOptions(lookups.patients, patientOptionLabel),
    [lookups.patients],
  );

  const handleSubmit = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      applyApiErrorsToForm(error, helpers);
    }
  };

  const renderBody = () => {
    if (lookups.loading) return <FormSkeleton />;
    if (lookups.error) {
      return (
        <ErrorState
          compact
          title={ADMISSION_MESSAGES.LOOKUPS_FAILED}
          message={lookups.error.message}
          onRetry={lookups.retry}
        />
      );
    }
    return (
      <Formik
        initialValues={initialValues}
        validationSchema={assigning ? bedAssignmentSchema : admissionSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, status }) => (
          <Form noValidate>
            <div className="form-grid">
              <FormSelect
                name="patientId"
                label="Patient"
                required
                placeholder="Select patient"
                options={patientOptions}
                helperText="Patients with an active admission are not listed."
                containerClassName="span-2"
              />
              {!assigning && <PlacementFields departments={lookups.departments} />}
              <DoctorField doctors={lookups.doctors} />
              <FormSelect
                name="admissionType"
                label="Admission type"
                required
                options={ADMISSION_TYPE_OPTIONS}
              />
              <FormDatePicker
                name="admittedAt"
                label="Admission date & time"
                mode="datetime-local"
                required
              />
              <FormInput
                name="diagnosis"
                label="Provisional diagnosis"
                placeholder="e.g. Community-acquired pneumonia"
              />
              <div className="span-2">
                <FormTextarea
                  name="reason"
                  label="Reason for admission"
                  required
                  rows={3}
                  maxLength={300}
                  placeholder="Presenting complaint and clinical indication"
                />
              </div>
            </div>
            <FormAlert>{status?.error}</FormAlert>
            <div className="form-actions">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" icon={UserPlus} loading={isSubmitting}>
                {assigning ? 'Assign patient' : 'Admit patient'}
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={assigning ? `Assign patient to ${bed.number}` : 'New Admission'}
      description={
        assigning
          ? `${bed.departmentName} · ${bed.type} bed. The patient is admitted to this bed.`
          : 'Admit a patient and allocate an inpatient bed.'
      }
      closeOnOverlayClick={false}
    >
      {renderBody()}
    </Modal>
  );
};

export default AdmissionFormModal;
