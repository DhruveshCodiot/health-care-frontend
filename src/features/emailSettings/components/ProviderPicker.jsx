import clsx from 'clsx';
import { useField } from 'formik';
import { PROVIDER_OPTIONS } from '../emailSettingsConstants';
import styles from './EmailSettings.module.css';

/** Provider cards (radio group): SMTP, Amazon SES and, for a tenant, the platform default. */
const ProviderPicker = ({ name = 'provider', scope, disabled = false }) => {
  const [field] = useField(name);
  const options = PROVIDER_OPTIONS.filter((option) => option.scopes.includes(scope));
  return (
    <div
      className={styles.providers}
      role="radiogroup"
      aria-label="Provider"
      style={{ '--provider-count': options.length }}
    >
      {options.map(({ value, label, description, icon: Icon }) => {
        const selected = field.value === value;
        return (
          <label key={value} className={clsx(styles.provider, selected && styles.providerSelected)}>
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={value}
              checked={selected}
              disabled={disabled}
              onChange={field.onChange}
              aria-describedby={`provider-${value}-description`}
            />
            <span className={styles.providerTitle}>
              <Icon size={18} aria-hidden="true" />
              {label}
              {selected && (
                <span className={styles.selectedTag} aria-hidden="true">
                  Selected
                </span>
              )}
            </span>
            <span className={styles.providerDescription} id={`provider-${value}-description`}>
              {description}
            </span>
          </label>
        );
      })}
    </div>
  );
};

export default ProviderPicker;
