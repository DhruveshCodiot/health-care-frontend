import { useField, useFormikContext } from 'formik';
import { BODY_GENDERS } from '../BodyPainSelector/bodyParts.config';
import AnatomyPainSelector from './AnatomyPainSelector';

/** First readable message from a Yup array error (string or per-item objects). */
const toMessage = (error) => {
  if (!error) return undefined;
  if (typeof error === 'string') return error;
  if (Array.isArray(error)) {
    const item = error.find(Boolean);
    return typeof item === 'string' ? item : Object.values(item ?? {})[0];
  }
  return undefined;
};

/**
 * Formik binding for the anatomy body map: `name` holds `[{ code, view }]`, `genderName` the
 * figure. `fallbackGender` (e.g. the patient's recorded sex) is drawn until a figure is chosen.
 * Same props as the classic `FormBodyPainSelector`, so the two can be swapped.
 */
const FormAnatomyPainSelector = ({
  name = 'painAreas',
  genderName = 'bodyGender',
  fallbackGender = BODY_GENDERS.MALE,
}) => {
  const { isSubmitting, submitCount } = useFormikContext();
  const [field, meta, helpers] = useField(name);
  const [genderField, , genderHelpers] = useField(genderName);
  const error = meta.touched || submitCount > 0 ? toMessage(meta.error) : undefined;

  return (
    <AnatomyPainSelector
      value={field.value ?? []}
      onChange={(next) => {
        helpers.setValue(next);
        helpers.setTouched(true, false);
      }}
      gender={genderField.value || fallbackGender}
      onGenderChange={(next) => genderHelpers.setValue(next)}
      error={error}
      disabled={isSubmitting}
    />
  );
};

export default FormAnatomyPainSelector;
