import { useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, ChevronDown, FileText, ImageIcon, Star, UploadCloud, X } from 'lucide-react';
import { Checkbox, Field } from '@/components/common';
import inputStyles from '@/components/common/Input/Input.module.css';
import { useFormField } from '@/components/form';
import FloatingList from '@/components/form/FloatingList';
import formStyles from '@/components/form/Form.module.css';
import listStyles from '@/components/form/SearchList.module.css';
import { fileAccept, fileHint, fileProblem } from '@/constants/files';
import { useFilePreview } from '@/hooks/useFilePreview';
import { isNewFile } from '@/services/fileService';
import { FIELD_TYPES, uploadFolder, uploadNoun } from '../formConstants';
import { maxUploads, rangeOf, scalePoints, starsOf } from '../formHelpers';
import styles from './Forms.module.css';

/**
 * The fill-in controls that are not a plain input: groups of choices, the multi-select
 * dropdown, the linear scale, the range slider, stars, the yes / no switch, the color picker
 * and uploads. Each binds to Formik under the field's id.
 */

/** Legend, helper and error around a control that has no single <label>-able input. */
const Group = ({ field, error, children }) => {
  const errorId = useId();
  return (
    <fieldset className={styles.group} aria-describedby={error ? errorId : undefined}>
      <legend className={styles.groupLabel}>
        {field.label}
        {field.required && (
          <span className={styles.asterisk} aria-hidden="true">
            *
          </span>
        )}
      </legend>
      {field.description && <p className={styles.groupHelp}>{field.description}</p>}
      {children}
      {error && (
        <p id={errorId} className={styles.groupError} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
};

const toggleIn = (list, value) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/* ------------------------------------------------------------------ choices */

export const CheckboxGroup = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const picked = Array.isArray(bound.value) ? bound.value : [];
  return (
    <Group field={field} error={error}>
      <div className={styles.choices}>
        {field.options.map((option) => (
          <Checkbox
            key={option.id}
            id={`${field.id}-${option.id}`}
            label={option.label}
            checked={picked.includes(option.value)}
            onChange={() => {
              helpers.setTouched(true, false);
              helpers.setValue(toggleIn(picked, option.value));
            }}
            disabled={isSubmitting}
          />
        ))}
      </div>
    </Group>
  );
};

/**
 * Dropdown with several selections: the closed field shows the picked options as chips; the
 * list stays open while options are ticked (click, or arrow keys and space / enter).
 */
export const MultiSelectAnswer = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const id = useId();
  const listId = `${id}-list`;
  const anchorRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { options } = field;
  const picked = Array.isArray(bound.value) ? bound.value : [];
  const chosen = options.filter((option) => picked.includes(option.value));
  const toggle = (value) => helpers.setValue(toggleIn(picked, value));

  const handleKeyDown = (event) => {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    const last = options.length - 1;
    if (key === 'Escape') setOpen(false);
    else if (key === 'ArrowDown') setActive((index) => (index >= last ? 0 : index + 1));
    else if (key === 'ArrowUp') setActive((index) => (index <= 0 ? last : index - 1));
    else if (key === 'Home') setActive(0);
    else if (key === 'End') setActive(last);
    else if (key === 'Enter' || key === ' ') toggle(options[active]?.value);
    else return;
    event.preventDefault();
  };

  return (
    <Field
      id={id}
      label={field.label}
      required={field.required}
      error={error}
      helperText={field.description ?? undefined}
    >
      <div
        ref={anchorRef}
        className={clsx(
          inputStyles.control,
          error && inputStyles.invalid,
          isSubmitting && inputStyles.disabled,
        )}
      >
        <button
          type="button"
          id={id}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? `${id}-option-${active}` : undefined}
          aria-invalid={Boolean(error)}
          className={styles.multiButton}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            setOpen(false);
            helpers.setTouched(true);
          }}
          disabled={isSubmitting}
        >
          {chosen.length ? (
            <span className={styles.chips}>
              {chosen.map((option) => (
                <span key={option.id} className={styles.chip}>
                  {option.label}
                </span>
              ))}
            </span>
          ) : (
            <span className={styles.multiPlaceholder}>Choose one or more…</span>
          )}
          <ChevronDown size={16} className={styles.multiChevron} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <FloatingList
          anchorRef={anchorRef}
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-label={field.label}
        >
          {options.map((option, index) => {
            const selected = picked.includes(option.value);
            return (
              // The button keeps the focus and the keyboard; the list only takes clicks.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={option.id}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={selected}
                className={clsx(listStyles.option, index === active && listStyles.active)}
                onClick={() => toggle(option.value)}
                onMouseEnter={() => setActive(index)}
              >
                <span>{option.label}</span>
                <span className={clsx(styles.tick, selected && styles.tickOn)} aria-hidden="true">
                  {selected && <Check size={12} />}
                </span>
              </li>
            );
          })}
        </FloatingList>
      )}
    </Field>
  );
};

/** Yes / no: the switch carries the question as its label. */
export const ToggleAnswer = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const on = Boolean(bound.value);
  return (
    <div className={styles.toggleField}>
      <label className={styles.switch}>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          onChange={(event) => {
            helpers.setTouched(true, false);
            helpers.setValue(event.target.checked);
          }}
          disabled={isSubmitting}
          aria-invalid={Boolean(error)}
        />
        <span className={styles.switchTrack} aria-hidden="true" />
        <span>
          {field.label}
          {field.required && (
            <span className={styles.asterisk} aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </span>
        <span className={styles.toggleState} aria-hidden="true">
          {on ? 'Yes' : 'No'}
        </span>
      </label>
      {field.description && <p className={styles.groupHelp}>{field.description}</p>}
      {error && (
        <p className={styles.groupError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

/* ------------------------------------------------------- numbers and scales */

export const ScaleGroup = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const { minLabel, maxLabel } = field.scale ?? {};
  return (
    <Group field={field} error={error}>
      <div className={styles.scale}>
        {minLabel && <span className={styles.scaleEnd}>{minLabel}</span>}
        <div className={styles.scalePoints} role="radiogroup" aria-label={field.label}>
          {scalePoints(field.scale).map((point) => {
            const value = String(point);
            const on = String(bound.value) === value;
            return (
              <label key={point} className={clsx(styles.scalePoint, on && styles.scalePointOn)}>
                <input
                  type="radio"
                  className="sr-only"
                  name={field.id}
                  value={value}
                  checked={on}
                  onChange={() => helpers.setValue(value)}
                  onBlur={() => helpers.setTouched(true)}
                  disabled={isSubmitting}
                />
                <span>{point}</span>
              </label>
            );
          })}
        </div>
        {maxLabel && <span className={styles.scaleEnd}>{maxLabel}</span>}
      </div>
    </Group>
  );
};

/** A small "Clear" link for answers that would otherwise be impossible to take back. */
const Clear = ({ onClick, disabled }) => (
  <button type="button" className={styles.clear} onClick={onClick} disabled={disabled}>
    Clear
  </button>
);

/** Slider between two limits. Nothing is stored until it is moved. */
export const RangeAnswer = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const { min, max, step } = rangeOf(field);
  const set = bound.value !== '' && bound.value != null;
  const value = set ? Number(bound.value) : min;
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <Group field={field} error={error}>
      <div className={styles.sliderRow}>
        <span className={styles.scaleEnd}>{min}</span>
        <input
          type="range"
          className={clsx(styles.slider, !set && styles.sliderUnset)}
          style={{ '--fill': `${fill}%` }}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={field.label}
          aria-valuetext={set ? String(value) : 'Not set'}
          onChange={(event) => helpers.setValue(event.target.value)}
          // A click on the starting position changes nothing, but is still an answer.
          onPointerUp={() => !set && helpers.setValue(String(min))}
          onBlur={() => helpers.setTouched(true)}
          disabled={isSubmitting}
        />
        <span className={styles.scaleEnd}>{max}</span>
        <output className={styles.rangeValue}>{set ? value : '—'}</output>
        {set && <Clear onClick={() => helpers.setValue('')} disabled={isSubmitting} />}
      </div>
    </Group>
  );
};

export const RatingAnswer = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const [hover, setHover] = useState(0);
  const stars = starsOf(field);
  const current = Number(bound.value) || 0;
  const lit = hover || current;
  return (
    <Group field={field} error={error}>
      <div className={styles.ratingRow}>
        {/* The hover preview ends when the pointer leaves the stars. */}
        <span className={styles.starsWrap} onMouseLeave={() => setHover(0)}>
          <div className={styles.stars} role="radiogroup" aria-label={field.label}>
            {Array.from({ length: stars }, (_, index) => {
              const star = index + 1;
              return (
                <label
                  key={star}
                  className={clsx(styles.star, star <= lit && styles.starOn)}
                  onMouseEnter={() => setHover(star)}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={field.id}
                    value={star}
                    aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                    checked={current === star}
                    onChange={() => helpers.setValue(String(star))}
                    onBlur={() => helpers.setTouched(true)}
                    disabled={isSubmitting}
                  />
                  <Star size={26} aria-hidden="true" />
                </label>
              );
            })}
          </div>
        </span>
        {current > 0 && (
          <>
            <span className={styles.scaleEnd}>
              {current} of {stars}
            </span>
            <Clear onClick={() => helpers.setValue('')} disabled={isSubmitting} />
          </>
        )}
      </div>
    </Group>
  );
};

/* -------------------------------------------------------------------- color */

export const ColorAnswer = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const value = bound.value || '';
  return (
    <Group field={field} error={error}>
      <div className={styles.colorRow}>
        <span className={clsx(styles.swatch, !value && styles.swatchEmpty)}>
          <input
            type="color"
            // The native picker always has a color; black stands in until one is picked.
            value={value || '#000000'}
            aria-label={field.label}
            onChange={(event) => helpers.setValue(event.target.value)}
            onBlur={() => helpers.setTouched(true)}
            disabled={isSubmitting}
          />
        </span>
        <span className={clsx(styles.colorCode, 'mono')}>{value || 'No color picked'}</span>
        {value && <Clear onClick={() => helpers.setValue('')} disabled={isSubmitting} />}
      </div>
    </Group>
  );
};

/* ------------------------------------------------------------------ uploads */

/** One picked (or already stored) file, with a button to take it out again. */
const UploadThumb = ({ file, folder, isImage, name, disabled, onRemove }) => {
  const { url } = useFilePreview(isImage ? file : null, folder);
  const Icon = isImage ? ImageIcon : FileText;
  return (
    <li className={styles.thumb}>
      {url ? <img src={url} alt={name} /> : <Icon size={22} aria-hidden="true" />}
      <span className={styles.thumbName} title={name}>
        {name}
      </span>
      <button
        type="button"
        className={styles.thumbRemove}
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Remove ${name}`}
      >
        <X size={13} aria-hidden="true" />
      </button>
    </li>
  );
};

/**
 * Image / file answer: click or drop to pick up to `upload.maxFiles`. The value is the list of
 * picked `File`s; they are uploaded through the shared file API when the form is submitted.
 */
export const UploadAnswer = ({ field }) => {
  const { field: bound, helpers, error, isSubmitting } = useFormField(field.id);
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState(null);
  const images = field.type === FIELD_TYPES.IMAGE;
  const folder = field.upload?.folder ?? uploadFolder(field.type);
  const most = maxUploads(field);
  const files = Array.isArray(bound.value) ? bound.value : [];
  const room = most - files.length;
  const noun = (count) => uploadNoun(field.type, count);

  const add = (list) => {
    const picked = [...list];
    if (picked.length === 0) return;
    // Files the folder cannot take are left out, with the reason shown.
    const misfit = picked.find((file) => fileProblem(file, folder));
    const fitting = picked.filter((file) => !fileProblem(file, folder));
    let reason = null;
    if (misfit) reason = `${misfit.name}: ${fileProblem(misfit, folder)}`;
    else if (fitting.length > room)
      reason = `Only ${most === 1 ? `one ${noun(1)}` : `${most} ${noun(2)}`} can be added`;
    setRejected(reason);
    helpers.setTouched(true, false);
    if (fitting.length) helpers.setValue([...files, ...fitting.slice(0, Math.max(room, 0))]);
  };

  return (
    <Group field={field} error={error ?? rejected}>
      {room > 0 && (
        <div
          className={clsx(
            formStyles.dropzone,
            over && formStyles.dragging,
            error && formStyles.dropzoneError,
          )}
          onDragOver={(event) => {
            event.preventDefault();
            if (!isSubmitting) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            if (!isSubmitting) add(event.dataTransfer.files);
          }}
        >
          <UploadCloud size={24} aria-hidden="true" />
          <p>
            <button
              type="button"
              className={formStyles.browse}
              onClick={() => inputRef.current?.click()}
              disabled={isSubmitting}
            >
              Click to upload
            </button>{' '}
            or drag and drop
          </p>
          <p className={formStyles.dropHint}>
            {fileHint(folder)}
            {most > 1 && ` · ${files.length} of ${most} added`}
          </p>
          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            aria-label={field.label}
            accept={fileAccept(folder)}
            multiple={most > 1}
            disabled={isSubmitting}
            aria-invalid={Boolean(error)}
            onChange={(event) => {
              add(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      )}
      {files.length > 0 && (
        <ul className={styles.thumbs} aria-label={`${field.label}: added ${noun(2)}`}>
          {files.map((file, index) => {
            const fresh = isNewFile(file);
            return (
              <UploadThumb
                key={fresh ? `${file.name}-${file.lastModified}-${index}` : file}
                file={file}
                folder={folder}
                isImage={fresh ? file.type.startsWith('image/') : images}
                name={fresh ? file.name : `${images ? 'Image' : 'File'} ${index + 1}`}
                disabled={isSubmitting}
                onRemove={() => {
                  setRejected(null);
                  helpers.setValue(files.filter((_, at) => at !== index));
                }}
              />
            );
          })}
        </ul>
      )}
    </Group>
  );
};
