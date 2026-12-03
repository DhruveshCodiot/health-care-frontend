import { forwardRef } from 'react';
import { Calendar } from 'lucide-react';
import Input from '../Input';

/**
 * Native date/datetime picker (accessible, localised by the browser, mobile friendly).
 * @param {{ mode?: 'date'|'datetime-local'|'time', min?: string, max?: string } & object} props
 */
const DatePicker = forwardRef(({ mode = 'date', ...rest }, ref) => (
  <Input ref={ref} type={mode} icon={Calendar} {...rest} />
));

DatePicker.displayName = 'DatePicker';

export default DatePicker;
