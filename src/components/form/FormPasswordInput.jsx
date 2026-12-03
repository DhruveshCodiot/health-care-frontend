import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import FormInput from './FormInput';
import styles from './Form.module.css';

/** Password input with show/hide toggle. */
const FormPasswordInput = ({ autoComplete = 'current-password', ...rest }) => {
  const [visible, setVisible] = useState(false);
  return (
    <FormInput
      type={visible ? 'text' : 'password'}
      icon={Lock}
      autoComplete={autoComplete}
      trailing={
        <button
          type="button"
          className={styles.visibilityToggle}
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      }
      {...rest}
    />
  );
};

export default FormPasswordInput;
