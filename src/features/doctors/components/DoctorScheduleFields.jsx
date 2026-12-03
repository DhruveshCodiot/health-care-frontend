import { useFormikContext } from 'formik';
import { CopyCheck } from 'lucide-react';
import { Button } from '@/components/common';
import { FormCheckbox, FormInput } from '@/components/form';
import { formatShiftLength } from '../doctorHelpers';
import styles from './DoctorForm.module.css';

/** Weekly working hours editor: one row per day with an enable checkbox and start/end times. */
const DoctorScheduleFields = () => {
  const { values, errors, submitCount, isSubmitting, setFieldValue } = useFormikContext();
  const schedule = values.schedule;
  const listError = submitCount > 0 && typeof errors.schedule === 'string' ? errors.schedule : null;
  const firstWorkingDay = schedule.find((slot) => slot.enabled);

  const copyFirstDayToAll = () => {
    if (!firstWorkingDay) return;
    setFieldValue(
      'schedule',
      schedule.map((slot) =>
        slot.enabled ? { ...slot, start: firstWorkingDay.start, end: firstWorkingDay.end } : slot,
      ),
    );
  };

  return (
    <fieldset
      className={styles.schedule}
      aria-describedby={listError ? 'schedule-error' : undefined}
    >
      <legend className="sr-only">Weekly schedule</legend>
      <div className={styles.scheduleToolbar}>
        <p className="text-muted">
          Select working days and consulting hours. Patients can only book within these hours.
        </p>
        <Button
          variant="outline"
          size="sm"
          icon={CopyCheck}
          onClick={copyFirstDayToAll}
          disabled={!firstWorkingDay || isSubmitting}
        >
          Copy {firstWorkingDay ? firstWorkingDay.day : 'first day'}&apos;s hours to all
        </Button>
      </div>

      <div className={styles.scheduleTable} role="table" aria-label="Working hours">
        <div className={styles.scheduleHead} role="row">
          <span role="columnheader">Day</span>
          <span role="columnheader">Start</span>
          <span role="columnheader">End</span>
          <span role="columnheader" className={styles.hoursCol}>
            Hours
          </span>
        </div>
        {schedule.map((slot, index) => (
          <div
            key={slot.day}
            className={styles.scheduleRow}
            role="row"
            data-enabled={slot.enabled || undefined}
          >
            <span role="cell">
              <FormCheckbox
                name={`schedule.${index}.enabled`}
                id={`schedule-${slot.day}`}
                label={slot.day}
              />
            </span>
            <span role="cell">
              <FormInput
                name={`schedule.${index}.start`}
                id={`schedule-${slot.day}-start`}
                type="time"
                label={`${slot.day} start time`}
                hideLabel
                disabled={!slot.enabled}
              />
            </span>
            <span role="cell">
              <FormInput
                name={`schedule.${index}.end`}
                id={`schedule-${slot.day}-end`}
                type="time"
                label={`${slot.day} end time`}
                hideLabel
                disabled={!slot.enabled}
              />
            </span>
            <span role="cell" className={styles.hoursCol}>
              {slot.enabled ? formatShiftLength(slot.start, slot.end) : 'Off'}
            </span>
          </div>
        ))}
      </div>

      {listError && (
        <p id="schedule-error" className={styles.scheduleError} role="alert">
          {listError}
        </p>
      )}
    </fieldset>
  );
};

export default DoctorScheduleFields;
