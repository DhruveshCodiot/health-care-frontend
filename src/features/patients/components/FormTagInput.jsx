import { useId, useState } from 'react';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { Field } from '@/components/common';
import { useFormField } from '@/components/form';
import inputStyles from '@/components/common/Input/Input.module.css';
import styles from './FormTagInput.module.css';

const SEPARATORS = ['Enter', ','];

/**
 * Formik-bound list of short text values (allergies, conditions).
 * Type and press Enter or comma to add; Backspace on an empty input removes the last tag.
 */
const FormTagInput = ({
  name,
  label,
  placeholder = 'Type and press Enter',
  helperText,
  tone = 'neutral',
  disabled,
}) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  const [draft, setDraft] = useState('');
  const id = useId();
  const tags = Array.isArray(field.value) ? field.value : [];
  const isDisabled = disabled || isSubmitting;

  const addTag = (raw) => {
    const value = raw.trim().replace(/,+$/, '');
    setDraft('');
    if (!value || tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) return;
    helpers.setValue([...tags, value]);
  };

  const removeTag = (index) => helpers.setValue(tags.filter((_, i) => i !== index));

  const handleKeyDown = (event) => {
    if (SEPARATORS.includes(event.key)) {
      event.preventDefault();
      addTag(draft);
    } else if (event.key === 'Backspace' && !draft && tags.length > 0) {
      removeTag(tags.length - 1);
    }
  };

  return (
    <Field
      id={id}
      label={label}
      error={error}
      helperText={helperText ?? 'Press Enter or comma to add'}
    >
      <div
        className={clsx(
          inputStyles.control,
          styles.control,
          error && inputStyles.invalid,
          isDisabled && inputStyles.disabled,
        )}
      >
        {tags.length > 0 && (
          <ul className={styles.tags} aria-label={label}>
            {tags.map((tag, index) => (
              <li key={tag} className={clsx(styles.tag, styles[tone])}>
                {tag}
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => removeTag(index)}
                  aria-label={`Remove ${tag}`}
                  disabled={isDisabled}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          id={id}
          className={clsx(inputStyles.input, styles.input)}
          value={draft}
          placeholder={tags.length ? '' : placeholder}
          disabled={isDisabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-helper`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addTag(draft);
            helpers.setTouched(true, false);
          }}
        />
      </div>
    </Field>
  );
};

export default FormTagInput;
