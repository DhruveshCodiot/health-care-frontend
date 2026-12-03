/** `aria-describedby` id for a field's error or helper text (matches <Field>). */
export const describedBy = (id, error, helperText) =>
  error ? `${id}-error` : helperText ? `${id}-helper` : undefined;
