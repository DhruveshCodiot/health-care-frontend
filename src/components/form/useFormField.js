import { useField, useFormikContext } from 'formik';

/**
 * Binds a control to Formik and derives the error to display.
 * Errors appear after the field is touched or after a submit attempt.
 */
export const useFormField = (name, options) => {
  const [field, meta, helpers] = useField(options ? { name, ...options } : name);
  const { submitCount, isSubmitting } = useFormikContext();
  const showError = (meta.touched || submitCount > 0) && meta.error;
  return {
    field,
    meta,
    helpers,
    error: showError ? meta.error : undefined,
    isSubmitting,
  };
};
