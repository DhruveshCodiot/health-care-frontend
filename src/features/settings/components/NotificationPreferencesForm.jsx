import { Form, Formik } from 'formik';
import { Save } from 'lucide-react';
import { Button, Checkbox } from '@/components/common';
import { FormAlert, FormCheckbox } from '@/components/form';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_CHANNELS } from '../settingsConstants';
import { isChannelFullyEnabled, setChannelForAll, toPreferenceValues } from '../settingsUtils';
import styles from './Settings.module.css';

/** Category x channel matrix of toggles. Column headers toggle a channel for every category. */
const NotificationPreferencesForm = ({ preferences, onSubmit }) => (
  <Formik initialValues={toPreferenceValues(preferences)} onSubmit={onSubmit} enableReinitialize>
    {({ values, setValues, isSubmitting, status, dirty, resetForm }) => (
      <Form noValidate className="stack">
        <div className={styles.matrixWrap}>
          <table className={styles.matrix}>
            <caption className="sr-only">Notification preferences by category and channel</caption>
            <thead>
              <tr>
                <th scope="col">Category</th>
                {NOTIFICATION_CHANNELS.map(({ key, label, icon: Icon }) => (
                  <th key={key} scope="col" className={styles.channelCell}>
                    <span className={styles.channelHeader}>
                      <Icon size={16} aria-hidden="true" />
                      {label}
                      <Checkbox
                        aria-label={`Enable ${label} for all categories`}
                        checked={isChannelFullyEnabled(values, key)}
                        onChange={(event) =>
                          setValues(setChannelForAll(values, key, event.target.checked))
                        }
                        disabled={isSubmitting}
                      />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_CATEGORIES.map((category) => (
                <tr key={category.key}>
                  <th scope="row">
                    <span className={styles.categoryLabel}>
                      <span className={styles.categoryName}>{category.label}</span>
                      <span className={styles.categoryHint}>{category.description}</span>
                    </span>
                  </th>
                  {NOTIFICATION_CHANNELS.map((channel) => (
                    <td key={channel.key} className={styles.channelCell}>
                      <span className={styles.channelToggle}>
                        <FormCheckbox
                          name={`${category.key}.${channel.key}`}
                          id={`pref-${category.key}-${channel.key}`}
                          aria-label={`${channel.label} notifications for ${category.label}`}
                        />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <FormAlert>{status?.error}</FormAlert>

        <div className="form-actions">
          <Button variant="outline" onClick={() => resetForm()} disabled={!dirty || isSubmitting}>
            Discard changes
          </Button>
          <Button type="submit" icon={Save} loading={isSubmitting} disabled={!dirty}>
            Save Preferences
          </Button>
        </div>
      </Form>
    )}
  </Formik>
);

export default NotificationPreferencesForm;
