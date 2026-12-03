import { useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { FileText, UploadCloud, X } from 'lucide-react';
import { useFormField } from './useFormField';
import inputStyles from '@/components/common/Input/Input.module.css';
import styles from './Form.module.css';

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * Drag-and-drop file field. Stores `File` (or `File[]` when `multiple`) in Formik.
 * Validate type/size in the Yup schema; `accept`/`maxSizeMb` here are UX hints.
 */
const FormFileUpload = ({
  name,
  label,
  required,
  helperText,
  disabled,
  accept,
  multiple = false,
  maxSizeMb = 10,
}) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const id = useId();
  const files = multiple ? (field.value ?? []) : field.value ? [field.value] : [];
  const isDisabled = disabled || isSubmitting;

  const setFiles = (fileList) => {
    const selected = [...fileList];
    helpers.setTouched(true, false);
    helpers.setValue(multiple ? [...files, ...selected] : (selected[0] ?? null));
  };

  const removeFile = (index) => {
    if (multiple) helpers.setValue(files.filter((_, i) => i !== index));
    else helpers.setValue(null);
  };

  return (
    <div className={inputStyles.field}>
      {label && (
        <label htmlFor={id} className={inputStyles.label}>
          {label}
          {required && (
            <span className={inputStyles.required} aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div
        className={clsx(
          styles.dropzone,
          dragging && styles.dragging,
          error && styles.dropzoneError,
        )}
        onDragOver={(event) => {
          event.preventDefault();
          if (!isDisabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!isDisabled) setFiles(event.dataTransfer.files);
        }}
      >
        <UploadCloud size={24} aria-hidden="true" />
        <p>
          <button
            type="button"
            className={styles.browse}
            onClick={() => inputRef.current?.click()}
            disabled={isDisabled}
          >
            Click to upload
          </button>{' '}
          or drag and drop
        </p>
        <p className={styles.dropHint}>{helperText ?? `Max ${maxSizeMb} MB per file`}</p>
        <input
          ref={inputRef}
          id={id}
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          disabled={isDisabled}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
      {files.length > 0 && (
        <ul className={styles.fileList}>
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className={styles.fileItem}>
              <FileText size={16} aria-hidden="true" />
              <span className={styles.fileName}>{file.name}</span>
              <span className={styles.fileSize}>{formatBytes(file.size)}</span>
              <button
                type="button"
                onClick={() => removeFile(index)}
                aria-label={`Remove ${file.name}`}
                className={styles.removeFile}
                disabled={isDisabled}
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className={inputStyles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default FormFileUpload;
