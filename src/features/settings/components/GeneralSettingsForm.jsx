import { Form, Formik } from 'formik';
import { Info, Save } from 'lucide-react';
import { Button } from '@/components/common';
import { FormAlert, FormInput, FormPhoneInput, FormSelect } from '@/components/form';
import { hospitalSettingsSchema } from '@/validations/settingsValidation';
import {
  APPOINTMENT_DURATION_OPTIONS,
  CURRENCY_OPTIONS,
  DATE_FORMAT_OPTIONS,
  SETTINGS_MESSAGES,
  TIMEZONE_OPTIONS,
} from '../settingsConstants';
import { toSettingsFormValues } from '../settingsUtils';
import styles from './Settings.module.css';

/**
 * Hospital-wide preferences. With `readOnly` every control is disabled via the fieldset
 * and the save actions are hidden (users without `settings.write`).
 */
const GeneralSettingsForm = ({ settings, readOnly, onSubmit }) => (
  <Formik
    initialValues={toSettingsFormValues(settings)}
    validationSchema={hospitalSettingsSchema}
    onSubmit={onSubmit}
    enableReinitialize
  >
    {({ isSubmitting, status, dirty, resetForm }) => (
      <Form noValidate className="stack">
        {readOnly && (
          <p className={styles.notice} role="note">
            <Info size={16} aria-hidden="true" />
            {SETTINGS_MESSAGES.READ_ONLY}
          </p>
        )}

        <fieldset className={styles.fieldset} disabled={readOnly}>
          <legend className="sr-only">Hospital information</legend>
          <div className="form-grid">
            <div className="span-2">
              <FormInput
                name="hospitalName"
                label="Hospital name"
                autoComplete="organization"
                required
              />
            </div>
            <FormInput
              name="contactEmail"
              type="email"
              label="Contact email"
              autoComplete="email"
            />
            <FormPhoneInput name="contactPhone" label="Contact phone" />
            <div className="span-2">
              <FormInput name="address" label="Address" autoComplete="street-address" />
            </div>
            <FormSelect
              name="timezone"
              label="Timezone"
              placeholder="Select timezone"
              options={TIMEZONE_OPTIONS}
              required
            />
            <FormSelect
              name="currency"
              label="Currency"
              placeholder="Select currency"
              options={CURRENCY_OPTIONS}
              required
            />
            <FormSelect
              name="dateFormat"
              label="Date format"
              placeholder="Select date format"
              options={DATE_FORMAT_OPTIONS}
              required
            />
            <FormSelect
              name="defaultAppointmentDuration"
              label="Default appointment duration"
              placeholder="Select duration"
              options={APPOINTMENT_DURATION_OPTIONS}
              helperText="Used when booking new appointments."
              required
            />
          </div>
        </fieldset>

        <FormAlert>{status?.error}</FormAlert>

        {!readOnly && (
          <div className="form-actions">
            <Button variant="outline" onClick={() => resetForm()} disabled={!dirty || isSubmitting}>
              Discard changes
            </Button>
            <Button type="submit" icon={Save} loading={isSubmitting} disabled={!dirty}>
              Save Settings
            </Button>
          </div>
        )}
      </Form>
    )}
  </Formik>
);

export default GeneralSettingsForm;
