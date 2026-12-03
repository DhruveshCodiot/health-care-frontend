import Select from '@/components/common/Select';
import { useFormField } from './useFormField';

/** Formik-bound select. `options: [{ value, label }]`. */
const FormSelect = ({ name, disabled, placeholder = 'Select…', ...rest }) => {
  const { field, error, isSubmitting } = useFormField(name);
  return (
    <Select
      id={rest.id ?? name}
      {...field}
      value={field.value ?? ''}
      error={error}
      placeholder={placeholder}
      disabled={disabled || isSubmitting}
      {...rest}
    />
  );
};

export default FormSelect;
