import { Textarea } from '@/components/common/Input';
import { useFormField } from './useFormField';

const FormTextarea = ({ name, disabled, maxLength, helperText, ...rest }) => {
  const { field, error, isSubmitting } = useFormField(name);
  const counter = maxLength ? `${(field.value ?? '').length}/${maxLength}` : undefined;
  return (
    <Textarea
      id={rest.id ?? name}
      {...field}
      value={field.value ?? ''}
      error={error}
      maxLength={maxLength}
      helperText={helperText ?? counter}
      disabled={disabled || isSubmitting}
      {...rest}
    />
  );
};

export default FormTextarea;
