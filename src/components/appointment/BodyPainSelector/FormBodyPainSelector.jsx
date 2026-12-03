import { useField, useFormikContext } from 'formik';
import BodyPainSelector from './BodyPainSelector';
import { BODY_GENDERS } from './bodyParts.config';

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
 * Formik binding for the body map: `name` holds `[{ code, view }]`, `genderName` the figure.
 * `fallbackGender` (e.g. the patient's recorded sex) is drawn until a figure is chosen.
 */
const FormBodyPainSelector = ({
  name = 'painAreas',
  genderName = 'bodyGender',
  fallbackGender = BODY_GENDERS.MALE,
}) => {
  const { isSubmitting, submitCount } = useFormikContext();
  const [field, meta, helpers] = useField(name);
  const [genderField, , genderHelpers] = useField(genderName);
  const error = meta.touched || submitCount > 0 ? toMessage(meta.error) : undefined;

  return (
    <BodyPainSelector
      value={field.value ?? []}
      onChange={(next) => {
        helpers.setValue(next);
        helpers.setTouched(true, false);
      }}
      gender={genderField.value || fallbackGender}
      onGenderChange={(gender) => genderHelpers.setValue(gender)}
      error={error}
      disabled={isSubmitting}
    />
  );
};

export default FormBodyPainSelector;
