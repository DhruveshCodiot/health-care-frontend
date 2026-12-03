import { Checkbox } from '@/components/common/Input';
import { useFormField } from './useFormField';

/** Formik-bound boolean checkbox. `label` may be a node. */
const FormCheckbox = ({ name, disabled, ...rest }) => {
  const { field, error, isSubmitting } = useFormField(name, { type: 'checkbox' });
  return (
    <Checkbox
      id={rest.id ?? name}
      {...field}
      checked={Boolean(field.checked)}
      error={error}
      disabled={disabled || isSubmitting}
      {...rest}
    />
  );
};

export default FormCheckbox;
