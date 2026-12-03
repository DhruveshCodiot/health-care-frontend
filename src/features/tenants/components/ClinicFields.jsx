import { useMemo } from 'react';
import { useFormikContext } from 'formik';
import { MapPin, Stethoscope } from 'lucide-react';
import { FormInput, FormPhoneField, FormSearchSelect } from '@/components/form';
import { useCountries, useStates } from '@/hooks/useLocations';
import {
  DEFAULT_CLINIC_COUNTRY,
  isUsCountry,
  US_STATE_CODES,
  US_STATE_OPTIONS,
} from '../tenantConstants';
import CityCombobox from './CityCombobox';

const stateName = (label) => label.replace(/\s*\([A-Z]{2}\)$/, '');
/** US states: the codes the API accepts (shown even when the state list can't be loaded). */
const US_STATES = US_STATE_OPTIONS.map((option) => ({
  value: option.value,
  label: stateName(option.label),
  hint: option.value,
}));
const US_CODES = new Set(US_STATE_CODES);

/**
 * Clinic site fields (Formik): `clinicName`, `clinicPhone` + `clinicPhoneCountryId`, `clinicAddress`, `clinicCountryId`,
 * `clinicState` (state code), `clinicCity` (+ `clinicCityId` when picked from the list),
 * `clinicPostalCode` (no time zone field: see `defaultTimezone`). Country, state and city are searched from the location
 * API; on save the address also gets its country / state / city ids (`withClinicLocation`).
 * Shared by the new-tenant form, the tenant's add-clinic dialog and the organization's clinics.
 */
const ClinicFields = () => {
  const { values, setFieldValue } = useFormikContext();
  const { countries, loading: countriesLoading } = useCountries();
  const countryId = Number(values.clinicCountryId) || '';
  const isUs = isUsCountry(countryId);
  const country =
    countries.find((item) => item.id === countryId) ?? (isUs ? DEFAULT_CLINIC_COUNTRY : null);
  const { states, loading: statesLoading } = useStates(country?.code);

  const countryOptions = useMemo(
    () =>
      countries.length
        ? countries.map((item) => ({
            value: item.id,
            label: item.name,
            hint: item.code,
          }))
        : [{ value: DEFAULT_CLINIC_COUNTRY.id, label: DEFAULT_CLINIC_COUNTRY.name, hint: 'US' }],
    [countries],
  );
  const stateOptions = useMemo(() => {
    if (isUs) {
      // the API's state list, limited to the codes a US address accepts
      const listed = states.filter((item) => US_CODES.has(item.code));
      return listed.length
        ? listed.map((item) => ({ value: item.code, label: item.name, hint: item.code }))
        : US_STATES;
    }
    return states.map((item) => ({ value: item.code, label: item.name, hint: item.code }));
  }, [states, isUs]);

  const clearCity = () => {
    setFieldValue('clinicCity', '');
    setFieldValue('clinicCityId', '');
  };

  return (
    <div className="form-grid">
      <FormInput
        name="clinicName"
        label="Clinic name"
        required
        icon={Stethoscope}
        placeholder="e.g. Riverbend PT – Downtown"
      />
      <FormPhoneField name="clinicPhone" countryName="clinicPhoneCountryId" label="Phone" />
      <FormInput
        name="clinicAddress"
        label="Street address"
        required
        icon={MapPin}
        placeholder="e.g. 120 Main Street, Suite 4"
        containerClassName="span-2"
      />
      <FormSearchSelect
        name="clinicCountryId"
        label="Country"
        required
        options={countryOptions}
        loading={countriesLoading}
        placeholder="Search country"
        emptyText="No country matches"
        onSelect={(option) => {
          // a new country: its states and cities start over
          setFieldValue('clinicState', '');
          clearCity();
          // an empty phone follows the clinic's country
          if (!String(values.clinicPhone ?? '').trim())
            setFieldValue('clinicPhoneCountryId', option.value);
        }}
      />
      <FormSearchSelect
        name="clinicState"
        label="State"
        required
        options={stateOptions}
        loading={statesLoading && !isUs}
        disabled={!country}
        placeholder={country ? 'Search state' : 'Choose the country first'}
        emptyText={statesLoading ? 'Loading…' : 'No state matches'}
        onSelect={() => {
          // a city picked from the list belongs to its state
          if (values.clinicCityId !== '' && values.clinicCityId != null) clearCity();
        }}
      />
      <CityCombobox required countryCode={country?.code} />
      <FormInput
        name="clinicPostalCode"
        label={isUs ? 'ZIP code' : 'Postal code'}
        required
        inputMode={isUs ? 'numeric' : 'text'}
        placeholder={isUs ? 'e.g. 97204' : 'Postal code'}
      />
    </div>
  );
};

export default ClinicFields;
