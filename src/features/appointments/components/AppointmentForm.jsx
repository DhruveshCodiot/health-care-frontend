import { useEffect, useRef, useState } from 'react';
import { Formik, useFormikContext } from 'formik';
import clsx from 'clsx';
import { ArrowLeft, ArrowRight, CalendarCheck, Check, Clock, Save } from 'lucide-react';
import { Button, Card } from '@/components/common';
import { FormAlert, FormDatePicker, FormInput, FormSelect, FormTextarea } from '@/components/form';
import { PainDetails } from '@/components/appointment/BodyPainSelector';
import { FormPainMap, PainMapSummary } from '@/components/appointment/painMap';
import { formatDate } from '@/utils/formatDate';
import { APPOINTMENT_TYPE_OPTIONS, DURATION_OPTIONS } from '../appointmentConstants';
import DoctorAvailability from './DoctorAvailability';
import PatientCombobox from './PatientCombobox';
import styles from './AppointmentForm.module.css';

/** Wizard steps and the form fields each one owns (used to validate a step and find errors). */
const STEPS = [
  {
    key: 'appointment',
    title: 'Appointment',
    fields: ['patientId', 'departmentId', 'doctorId', 'date', 'time', 'duration', 'type', 'room'],
  },
  { key: 'pain', title: 'Pain location', fields: ['bodyGender', 'painAreas'] },
  {
    key: 'symptoms',
    title: 'Symptoms',
    fields: ['reason', 'painDescription', 'painSeverity', 'painDuration', 'painType', 'notes'],
  },
  { key: 'review', title: 'Review', fields: [] },
];
const LAST_STEP = STEPS.length - 1;

const firstStepWithError = (errors) =>
  STEPS.findIndex((step) => step.fields.some((field) => errors[field]));

/** Progress bar: one segment per step; any step can be revisited by clicking it. */
const StepProgress = ({ step, onSelect, completed }) => (
  <nav aria-label="Appointment form progress" className={styles.progress}>
    <ol>
      {STEPS.map((item, index) => {
        const state = index === step ? 'current' : completed[index] ? 'done' : 'todo';
        return (
          <li key={item.key} className={styles[`step-${state}`]}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={index === step ? 'step' : undefined}
            >
              <span className={styles.stepBar} aria-hidden="true" />
              <span className={styles.stepLabel}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {state === 'done' ? <Check size={12} /> : index + 1}
                </span>
                {item.title}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  </nav>
);

/** Review step: everything that will be saved, read-only. */
const ReviewStep = ({ values, careTeam, patient, gender }) => {
  const doctor = careTeam.findDoctor(values.doctorId);
  const department = careTeam.departmentOptions.find(
    (option) => String(option.value) === String(values.departmentId),
  );
  const duration = DURATION_OPTIONS.find(
    (option) => String(option.value) === String(values.duration),
  );
  const when =
    values.date && values.time ? `${formatDate(`${values.date}T${values.time}`, 'dateTime')}` : '—';
  const rows = [
    ['Patient', patient?.name ?? values.patientId ?? '—'],
    ['Doctor', doctor?.name ?? '—'],
    ['Department', department?.label ?? '—'],
    ['When', when],
    ['Duration', duration?.label ?? `${values.duration} min`],
    ['Type', values.type || '—'],
    ['Room', values.room || 'Doctor’s room'],
    ['Reason for visit', values.reason || '—'],
  ];

  return (
    <div className={styles.sections}>
      <Card framed title="Appointment" subtitle="Check the details before booking.">
        <dl className={styles.review}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card framed title="Pain & symptoms">
        <PainMapSummary
          areas={values.painAreas}
          gender={gender}
          description={values.painDescription}
          severity={values.painSeverity}
          duration={values.painDuration}
          type={values.painType}
          emptyText="No pain areas selected."
        />
        {values.notes && (
          <p className={styles.reviewNotes}>
            <strong>Notes:</strong> {values.notes}
          </p>
        )}
      </Card>
    </div>
  );
};

const AppointmentWizard = ({
  careTeam,
  initialPatient,
  appointmentId,
  minDate,
  onCancel,
  submitLabel,
  isEdit,
}) => {
  const {
    values,
    errors,
    touched,
    status,
    isSubmitting,
    submitCount,
    dirty,
    setFieldValue,
    setTouched,
    validateForm,
    handleSubmit,
  } = useFormikContext();
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState(() => new Set([0]));
  const [focusRequest, setFocusRequest] = useState(0);
  const [patient, setPatient] = useState(initialPatient ?? null);
  const panelsRef = useRef([]);
  const suggestedRef = useRef(false);
  const handledSubmitRef = useRef(0);

  const doctorOptions = careTeam.getDoctorOptions(values.departmentId);
  const patientGender = patient?.gender;
  const figure = values.bodyGender || patientGender || 'male';

  const goTo = (index) => {
    setStep(index);
    setVisited((current) => new Set(current).add(index));
  };

  // ---------- patient / doctor helpers (unchanged behaviour) ----------
  const assignDoctor = (doctorId) => {
    const previous = careTeam.findDoctor(values.doctorId);
    const doctor = careTeam.findDoctor(doctorId);
    setFieldValue('doctorId', doctorId);
    if (doctor?.departmentId) setFieldValue('departmentId', doctor.departmentId);
    if (doctor?.room && (!values.room || values.room === previous?.room))
      setFieldValue('room', doctor.room);
  };

  /** Patient chosen: suggest their doctor and draw the body figure matching their record. */
  const handlePatient = (selected) => {
    setPatient(selected);
    if (!selected) return;
    if (selected.gender && !values.bodyGender) setFieldValue('bodyGender', selected.gender);
    if (!selected.doctorId || values.doctorId) return;
    setFieldValue('doctorId', selected.doctorId);
    if (selected.departmentId) setFieldValue('departmentId', selected.departmentId);
  };

  useEffect(() => {
    if (suggestedRef.current || !initialPatient) return;
    suggestedRef.current = true;
    handlePatient(initialPatient);
    // Run once when the pre-selected patient's details arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPatient]);

  const handleDepartmentChange = (event) => {
    const departmentId = event.target.value;
    setFieldValue('departmentId', departmentId);
    const doctor = careTeam.findDoctor(values.doctorId);
    if (doctor && doctor.departmentId !== departmentId) setFieldValue('doctorId', '');
  };

  // ---------- step navigation ----------
  const requestFocus = () => setFocusRequest((count) => count + 1);

  const goNext = async () => {
    const nextErrors = await validateForm();
    const fields = STEPS[step].fields;
    setTouched({ ...touched, ...Object.fromEntries(fields.map((field) => [field, true])) }, false);
    if (fields.some((field) => nextErrors[field])) {
      requestFocus();
      return;
    }
    goTo(Math.min(step + 1, LAST_STEP));
  };

  // After a failed submit (client or server errors), open the first step with a problem.
  useEffect(() => {
    if (isSubmitting || submitCount === handledSubmitRef.current) return;
    handledSubmitRef.current = submitCount;
    const target = firstStepWithError(errors);
    if (target === -1) return;
    goTo(target);
    requestFocus();
  }, [isSubmitting, submitCount, errors]);

  // Move focus to the first invalid control of the visible step.
  useEffect(() => {
    if (!focusRequest) return;
    const panel = panelsRef.current[step];
    const invalid = panel?.querySelector('[aria-invalid="true"], [role="alert"]');
    const target = invalid?.matches('[role="alert"]')
      ? panel.querySelector('[role="checkbox"], input, select, textarea')
      : invalid;
    target?.focus?.();
    target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [focusRequest, step]);

  // Enter in a field moves on a step instead of booking early.
  const onFormSubmit = (event) => {
    if (step < LAST_STEP && !isEdit) {
      event.preventDefault();
      goNext();
      return;
    }
    handleSubmit(event);
  };

  const completed = STEPS.map(
    (item, index) =>
      index !== step && visited.has(index) && !item.fields.some((field) => errors[field]),
  );

  const panel = (index, children) => (
    <section
      ref={(node) => {
        panelsRef.current[index] = node;
      }}
      hidden={index !== step}
      aria-label={STEPS[index].title}
      className={clsx(styles.panel, index === step && styles.panelActive)}
    >
      {children}
    </section>
  );

  return (
    <form noValidate className={styles.form} aria-label="Appointment form" onSubmit={onFormSubmit}>
      <StepProgress step={step} onSelect={goTo} completed={completed} />

      {panel(
        0,
        <div className={styles.sections}>
          <Card
            framed
            title="Patient & provider"
            subtitle="Who the appointment is for and who will see them."
          >
            <div className="form-grid">
              <div className="span-2">
                <PatientCombobox
                  name="patientId"
                  label="Patient"
                  required
                  initialPatient={initialPatient}
                  onSelect={handlePatient}
                />
              </div>
              <FormSelect
                name="departmentId"
                label="Department"
                required
                placeholder="Select department"
                options={careTeam.departmentOptions}
                loading={careTeam.loading}
                onChange={handleDepartmentChange}
                helperText="Filled automatically from the doctor"
              />
              <FormSelect
                name="doctorId"
                label="Doctor"
                required
                placeholder="Select doctor"
                options={doctorOptions}
                loading={careTeam.loading}
                onChange={(event) => assignDoctor(event.target.value)}
                helperText={careTeam.error ? 'Doctor list could not be loaded.' : undefined}
              />
            </div>
          </Card>

          <Card framed title="Schedule" subtitle="Date, time and location of the visit.">
            <div className="form-grid">
              <FormDatePicker name="date" label="Date" required min={minDate} />
              <FormInput
                name="time"
                type="time"
                label="Start time"
                required
                step={900}
                icon={Clock}
              />
              <FormSelect
                name="duration"
                label="Duration"
                required
                placeholder="Select duration"
                options={DURATION_OPTIONS}
              />
              <FormSelect
                name="type"
                label="Appointment type"
                required
                placeholder="Select type"
                options={APPOINTMENT_TYPE_OPTIONS}
              />
              <FormInput
                name="room"
                label="Room"
                placeholder="e.g. CAR-210"
                helperText="Defaults to the doctor's room"
              />
              <div className="span-2">
                <DoctorAvailability
                  doctorId={values.doctorId}
                  date={values.date}
                  excludeId={appointmentId}
                />
              </div>
            </div>
          </Card>
        </div>,
      )}

      {panel(
        1,
        <Card
          framed
          title="Where does it hurt?"
          subtitle="Mark every painful area on the body map. Optional — skip it for visits that don't involve pain."
        >
          <FormPainMap fallbackGender={figure} />
        </Card>,
      )}

      {panel(
        2,
        <Card
          framed
          title="Symptoms & visit details"
          subtitle="Describe the pain so the clinician can prepare."
        >
          <div className={styles.stack}>
            <FormInput
              name="reason"
              label="Reason for visit"
              required
              placeholder="e.g. Knee pain after a fall"
            />
            <PainDetails />
            <FormTextarea
              name="notes"
              label="Additional notes"
              maxLength={1000}
              rows={3}
              placeholder="Preparation instructions, interpreter needs, referrals…"
            />
          </div>
        </Card>,
      )}

      {panel(
        3,
        <ReviewStep values={values} careTeam={careTeam} patient={patient} gender={figure} />,
      )}

      <div className={styles.footer}>
        <FormAlert>{status?.error}</FormAlert>
        <div className={styles.actions}>
          {step === 0 ? (
            <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
          ) : (
            <Button
              variant="outline"
              icon={ArrowLeft}
              onClick={() => goTo(step - 1)}
              disabled={isSubmitting}
            >
              Back
            </Button>
          )}
          <span className={styles.stepCount}>
            Step {step + 1} of {STEPS.length}
          </span>
          <div className={styles.actionsEnd}>
            {isEdit && (
              <Button
                type="submit"
                variant={step === LAST_STEP ? 'primary' : 'outline'}
                icon={Save}
                loading={isSubmitting}
                disabled={!dirty}
              >
                {submitLabel}
              </Button>
            )}
            {step < LAST_STEP && (
              <Button iconRight={ArrowRight} onClick={goNext} disabled={isSubmitting}>
                Next
              </Button>
            )}
            {!isEdit && step === LAST_STEP && (
              <Button type="submit" icon={CalendarCheck} loading={isSubmitting}>
                {submitLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
};

/**
 * Shared create / edit appointment form: a four-step wizard (appointment, pain location,
 * symptoms, review). All steps stay mounted, so values survive moving back and forth; "Next"
 * validates the current step. In edit mode "Save Changes" is available on every step.
 *
 * @param {{ initialValues: object, validationSchema: object, onSubmit: Function, onCancel: () => void,
 *   submitLabel: string, careTeam: object, initialPatient?: object|null, appointmentId?: string,
 *   minDate?: string, requireChanges?: boolean }} props
 */
const AppointmentForm = ({
  initialValues,
  validationSchema,
  onSubmit,
  onCancel,
  submitLabel,
  careTeam,
  initialPatient,
  appointmentId,
  minDate,
  requireChanges = false,
}) => (
  <Formik initialValues={initialValues} validationSchema={validationSchema} onSubmit={onSubmit}>
    <AppointmentWizard
      careTeam={careTeam}
      initialPatient={initialPatient}
      appointmentId={appointmentId}
      minDate={minDate}
      onCancel={onCancel}
      submitLabel={submitLabel}
      isEdit={requireChanges}
    />
  </Formik>
);

export default AppointmentForm;
