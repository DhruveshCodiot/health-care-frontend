import { useFormikContext } from 'formik';
import clsx from 'clsx';
import { Checkbox } from '@/components/common';
import platformStyles from '@/features/platform/components/Platform.module.css';
import styles from './Organization.module.css';

/**
 * Which clinics a user works at (Formik: `clinicIds`, `allClinics`). Nothing is selected to
 * start with; tick one or more clinics, or "All clinics" to include clinics added later.
 * Inactive clinics are only listed while the user is still assigned to them.
 */
const ClinicPicker = ({ clinics = [], loading = false }) => {
  const { values, errors, touched, setFieldValue, setFieldTouched } = useFormikContext();
  const selected = new Set(values.clinicIds);
  const options = clinics.filter(
    (clinic) => clinic.status !== 'inactive' || selected.has(clinic.id),
  );
  const error = (touched.clinicIds || touched.allClinics) && errors.clinicIds;

  const toggle = (id, on) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setFieldValue('clinicIds', [...next]);
    setFieldTouched('clinicIds', true, false);
  };

  let summary = 'No clinic selected';
  if (values.allClinics) summary = 'Every clinic, including new ones';
  else if (selected.size > 0)
    summary = `${selected.size} of ${options.length} ${options.length === 1 ? 'clinic' : 'clinics'} selected`;

  return (
    <div>
      <div
        className={clsx(styles.clinicPicker, error && styles.clinicPickerInvalid)}
        role="group"
        aria-label="Clinics"
        aria-describedby={error ? 'clinicIds-error' : undefined}
      >
        <div className={styles.clinicPickerHead}>
          <Checkbox
            label="All clinics"
            checked={values.allClinics}
            onChange={(event) => {
              setFieldValue('allClinics', event.target.checked);
              setFieldTouched('allClinics', true, false);
            }}
          />
          <span className={styles.groupCount} aria-live="polite">
            {summary}
          </span>
        </div>
        {options.length === 0 ? (
          <p className={styles.empty}>
            {loading ? 'Loading clinics…' : 'No active clinics yet. Add a clinic first.'}
          </p>
        ) : (
          <ul className={styles.clinicOptions}>
            {options.map((clinic) => {
              const on = values.allClinics || selected.has(clinic.id);
              return (
                <li
                  key={clinic.id}
                  className={clsx(styles.clinicOption, on && styles.clinicOptionOn)}
                >
                  <Checkbox
                    label={clinic.status === 'inactive' ? `${clinic.name} (inactive)` : clinic.name}
                    checked={on}
                    disabled={values.allClinics}
                    onChange={(event) => toggle(clinic.id, event.target.checked)}
                  />
                  <small>
                    {[clinic.city, clinic.state].filter(Boolean).join(', ') || clinic.code}
                  </small>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {error && (
        <p id="clinicIds-error" className={platformStyles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default ClinicPicker;
