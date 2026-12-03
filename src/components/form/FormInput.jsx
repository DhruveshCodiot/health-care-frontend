import Input from '@/components/common/Input';
import { useFormField } from './useFormField';

/**
 * Formik-bound text input.
 * Supports: label, required, helperText, disabled, loading, placeholder (+ any input attribute).
 */
const FormInput = ({ name, disabled, ...rest }) => {
  const { field, error, isSubmitting } = useFormField(name);
  return (
    <Input
      id={rest.id ?? name}
      {...field}
      value={field.value ?? ''}
      error={error}
      disabled={disabled || isSubmitting}
      {...rest}
    />
  );
};

export default FormInput;
