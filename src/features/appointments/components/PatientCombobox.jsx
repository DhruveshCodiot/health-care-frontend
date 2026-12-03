import { useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { Search, X } from 'lucide-react';
import { Avatar, Field, Spinner } from '@/components/common';
import { useFormField } from '@/components/form';
import inputStyles from '@/components/common/Input/Input.module.css';
import { usePatientSearch } from '@/features/patients/patientHooks';
import FloatingList from '@/components/form/FloatingList';
import styles from './PatientCombobox.module.css';

/**
 * Formik-bound, server-searched patient picker (WAI-ARIA combobox pattern).
 * Stores the patient id; `initialPatient` labels a pre-selected value.
 *
 * @param {{ name: string, label: string, required?: boolean, disabled?: boolean,
 *   initialPatient?: { id: string, name: string, phone?: string }|null,
 *   onSelect?: (patient: object|null) => void }} props
 */
const PatientCombobox = ({ name, label, required, disabled, initialPatient, onSelect }) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  const id = useId();
  const listboxId = `${id}-listbox`;
  const wrapperRef = useRef(null);
  const [selected, setSelected] = useState(initialPatient ?? null);
  const [term, setTerm] = useState('');
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const { results, loading } = usePatientSearch(open ? term : '');
  const isDisabled = disabled || isSubmitting;

  // Label a value that was pre-selected before its details loaded (e.g. ?patientId=).
  useEffect(() => {
    if (initialPatient && initialPatient.id === field.value && selected?.id !== initialPatient.id) {
      setSelected(initialPatient);
    }
  }, [initialPatient, field.value, selected]);

  const choose = (patient) => {
    setSelected(patient);
    setEditing(false);
    setTerm('');
    setOpen(false);
    setActiveIndex(-1);
    helpers.setValue(patient.id);
    onSelect?.(patient);
  };

  const clear = () => {
    setSelected(null);
    setTerm('');
    helpers.setValue('');
    onSelect?.(null);
  };

  const handleChange = (event) => {
    setTerm(event.target.value);
    setEditing(true);
    setOpen(true);
    setActiveIndex(0);
    if (field.value) clear();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && results[activeIndex]) {
      event.preventDefault();
      choose(results[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const handleBlur = () => {
    setOpen(false);
    setEditing(false);
    setTerm('');
    helpers.setTouched(true);
  };

  const inputValue = editing ? term : (selected?.name ?? '');
  const activeId =
    open && results[activeIndex] ? `${id}-option-${results[activeIndex].id}` : undefined;

  return (
    <Field id={id} label={label} required={required} error={error}>
      <div className={styles.wrapper} ref={wrapperRef}>
        <div
          className={clsx(
            inputStyles.control,
            error && inputStyles.invalid,
            isDisabled && inputStyles.disabled,
          )}
        >
          {selected && !editing ? (
            <Avatar name={selected.name} size="xs" className={styles.leading} />
          ) : (
            <Search size={16} className={inputStyles.leadingIcon} aria-hidden="true" />
          )}
          <input
            id={id}
            role="combobox"
            aria-expanded={open}
            // while the list is open, Escape closes it (not a surrounding dialog)
            data-owns-escape={open || undefined}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            aria-required={required}
            autoComplete="off"
            className={clsx(inputStyles.input, styles.input)}
            placeholder="Search by name, ID or phone…"
            value={inputValue}
            disabled={isDisabled}
            onChange={handleChange}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
          {loading && open && <Spinner size="sm" className={inputStyles.trailing} />}
          {!loading && selected && !isDisabled && (
            <button
              type="button"
              className={styles.clear}
              onClick={clear}
              aria-label="Clear selected patient"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {open && (
          <FloatingList
            anchorRef={wrapperRef}
            id={listboxId}
            role="listbox"
            aria-label="Matching patients"
          >
            {results.length === 0 && (
              <li className={styles.empty} role="presentation">
                {loading ? 'Searching…' : 'No patients match your search'}
              </li>
            )}
            {results.map((patient, index) => (
              // Mouse selection uses onMouseDown so it fires before the input blurs;
              // keyboard selection is handled by the combobox input.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={patient.id}
                id={`${id}-option-${patient.id}`}
                role="option"
                aria-selected={index === activeIndex}
                className={clsx(styles.option, index === activeIndex && styles.active)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(patient)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <Avatar name={patient.name} size="sm" />
                <span className={styles.optionText}>
                  <span className={styles.optionName}>{patient.name}</span>
                  <span className={styles.optionMeta}>
                    {patient.id} · {patient.phone}
                  </span>
                </span>
              </li>
            ))}
          </FloatingList>
        )}
      </div>
    </Field>
  );
};

export default PatientCombobox;
