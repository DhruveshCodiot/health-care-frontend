import { useMemo } from 'react';
import { useFormikContext } from 'formik';
import clsx from 'clsx';
import { Phone } from 'lucide-react';
import Field from '@/components/common/Input/Field';
import inputStyles from '@/components/common/Input/Input.module.css';
import { useCountries } from '@/hooks/useLocations';
import { PHONE_COUNTRY_IDS } from '@/utils/phone';
import FormSearchSelect from './FormSearchSelect';
import { useFormField } from './useFormField';
import styles from './FormPhoneField.module.css';

const US_OPTION = {
  value: PHONE_COUNTRY_IDS.US,
  label: 'United States',
  hint: '+1',
  short: 'US +1',
};

const dialCode = (phoneCode) => `+${String(phoneCode).replace(/^\+/, '')}`;

const PLACEHOLDERS = {
  [PHONE_COUNTRY_IDS.US]: '(512) 555-0100',
  [PHONE_COUNTRY_IDS.CA]: '(416) 555-0100',
  [PHONE_COUNTRY_IDS.IN]: '98765 43210',
};

/**
 * Phone number with its country (Formik): a searchable country-code picker (`countryName`,
 * the id from GET /countries) and the number without the country code (`name`). The API checks
 * the number against its country; `phoneProblem` (utils/phone) mirrors those rules.
 *
 * @param {{ name: string, countryName: string, label?: string, required?: boolean,
 *   helperText?: string, containerClassName?: string }} props
 */
const FormPhoneField = ({
  name,
  countryName,
  label = 'Phone',
  required = false,
  helperText,
  containerClassName,
}) => {
  const { field, error, isSubmitting } = useFormField(name);
  const { values } = useFormikContext();
  const { countries, loading } = useCountries();
  const id = `${name}-number`;

  const options = useMemo(() => {
    const listed = countries
      .filter((country) => country.phoneCode)
      .map((country) => {
        const code = dialCode(country.phoneCode);
        return {
          value: country.id,
          label: country.name,
          hint: code,
          short: `${country.code} ${code}`,
        };
      });
    return listed.length ? listed : [US_OPTION];
  }, [countries]);

  return (
    <Field
      id={id}
      label={label}
      required={required}
      error={error}
      helperText={helperText}
      className={containerClassName}
    >
      <div className={styles.row}>
        <FormSearchSelect
          name={countryName}
          label={`${label} country code`}
          hideLabel
          options={options}
          loading={loading}
          placeholder="Code"
          emptyText="No country matches"
          displayValue={(option) => option.short ?? option.hint}
          listClassName={styles.list}
          containerClassName={styles.code}
        />
        <div
          className={clsx(
            inputStyles.control,
            error && inputStyles.invalid,
            isSubmitting && inputStyles.disabled,
          )}
        >
          <Phone size={16} className={inputStyles.leadingIcon} aria-hidden="true" />
          <input
            id={id}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            className={inputStyles.input}
            placeholder={PLACEHOLDERS[Number(values[countryName])] ?? 'Phone number'}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : helperText ? `${id}-helper` : undefined}
            disabled={isSubmitting}
            {...field}
            value={field.value ?? ''}
          />
        </div>
      </div>
    </Field>
  );
};

export default FormPhoneField;
