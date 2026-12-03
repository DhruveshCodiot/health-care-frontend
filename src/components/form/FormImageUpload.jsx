import { useId, useRef } from 'react';
import clsx from 'clsx';
import { ImageIcon, Trash2, Upload } from 'lucide-react';
import Button from '@/components/common/Button';
import inputStyles from '@/components/common/Input/Input.module.css';
import { fileAccept, fileHint } from '@/constants/files';
import { useFilePreview } from '@/hooks/useFilePreview';
import { isNewFile } from '@/services/fileService';
import { useFormField } from './useFormField';
import styles from './Form.module.css';

/**
 * One image of a record (logo, photo, scan) with a preview. The Formik value is `null`, the id
 * of the saved file, or the newly picked `File`. Nothing is uploaded here: on save, pass the
 * value to `fileService.resolveFileId(value, folder)` - it uploads only a new file.
 *
 * @param {{ name: string, label: string, folder: string, shape?: 'circle'|'square',
 *   required?: boolean, helperText?: string, disabled?: boolean }} props
 */
const FormImageUpload = ({
  name,
  label,
  folder,
  shape = 'square',
  required,
  helperText,
  disabled,
}) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  const inputRef = useRef(null);
  const id = useId();
  const value = field.value ?? null;
  const { url, loading } = useFilePreview(value, folder);
  const isDisabled = disabled || isSubmitting;

  const pick = (file) => {
    if (!file) return;
    helpers.setTouched(true, false);
    helpers.setValue(file);
  };

  return (
    <div className={inputStyles.field}>
      <label htmlFor={id} className={inputStyles.label}>
        {label}
        {required && (
          <span className={inputStyles.required} aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className={styles.imageRow}>
        <span className={clsx(styles.imagePreview, shape === 'circle' && styles.imageCircle)}>
          {url ? (
            <img src={url} alt={`${label} preview`} />
          ) : (
            <ImageIcon size={22} aria-hidden="true" />
          )}
        </span>
        <div className={styles.imageBody}>
          <div className={styles.imageActions}>
            <Button
              variant="outline"
              size="sm"
              icon={Upload}
              onClick={() => inputRef.current?.click()}
              disabled={isDisabled}
            >
              {value ? 'Change' : 'Upload'}
            </Button>
            {value && (
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                onClick={() => helpers.setValue(null)}
                disabled={isDisabled}
              >
                Remove
              </Button>
            )}
          </div>
          <p className={styles.dropHint}>
            {isNewFile(value) ? `${value.name} · uploaded when you save` : null}
            {!isNewFile(value) && (loading ? 'Loading…' : (helperText ?? fileHint(folder)))}
          </p>
        </div>
        <input
          ref={inputRef}
          id={id}
          type="file"
          className="sr-only"
          accept={fileAccept(folder)}
          disabled={isDisabled}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            pick(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
      {error && (
        <p className={inputStyles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default FormImageUpload;
