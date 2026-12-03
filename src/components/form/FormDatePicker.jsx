import DatePicker from '@/components/common/DatePicker';
import { useFormField } from './useFormField';

/** Formik-bound native date picker. Values are `YYYY-MM-DD` (or `YYYY-MM-DDTHH:mm` for datetime-local). */
const FormDatePicker = ({ name, disabled, ...rest }) => {
  const { field, error, isSubmitting } = useFormField(name);
  return (
    <DatePicker
      id={rest.id ?? name}
      {...field}
      value={field.value ?? ''}
      error={error}
      disabled={disabled || isSubmitting}
      {...rest}
    />
  );
};

export default FormDatePicker;
