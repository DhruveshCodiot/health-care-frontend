import { Phone } from 'lucide-react';
import FormInput from './FormInput';

/** Phone input: numeric keypad on mobile, autocomplete hint, phone icon. Validation lives in Yup. */
const FormPhoneInput = ({ placeholder = '+1 555 123 4567', ...rest }) => (
  <FormInput
    type="tel"
    inputMode="tel"
    autoComplete="tel"
    icon={Phone}
    placeholder={placeholder}
    {...rest}
  />
);

export default FormPhoneInput;
