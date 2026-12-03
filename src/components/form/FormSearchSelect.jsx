import { useId, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, ChevronDown, Search } from 'lucide-react';
import Field from '@/components/common/Input/Field';
import Spinner from '@/components/common/Spinner';
import inputStyles from '@/components/common/Input/Input.module.css';
import FloatingList from './FloatingList';
import { useFormField } from './useFormField';
import styles from './SearchList.module.css';

/** Rows drawn at once; typing narrows long lists (time zones, countries) down. */
const MAX_SHOWN = 60;

/**
 * Formik-bound, searchable select (WAI-ARIA combobox): type to filter a loaded list, then pick
 * one. Only listed values can be chosen; leaving the field without picking keeps the previous
 * value. `options: [{ value, label, hint? }]` (`hint` is shown on the right and searched too).
 *
 * @param {{ name: string, label: string, options: Array<{ value: string|number, label: string,
 *   hint?: string }>, required?: boolean, disabled?: boolean, loading?: boolean,
 *   placeholder?: string, helperText?: string, emptyText?: string,
 *   onSelect?: (option: object) => void, containerClassName?: string, hideLabel?: boolean,
 *   displayValue?: (option: object) => string, listClassName?: string }} props
 */
const FormSearchSelect = ({
  name,
  label,
  options = [],
  required = false,
  disabled = false,
  loading = false,
  placeholder = 'Search…',
  helperText,
  emptyText = 'Nothing matches your search',
  onSelect,
  containerClassName,
  hideLabel = false,
  displayValue = (option) => option.label,
  listClassName,
}) => {
  const { field, error, helpers, isSubmitting } = useFormField(name);
  const id = useId();
  const listboxId = `${id}-listbox`;
  const wrapperRef = useRef(null);
  const [term, setTerm] = useState('');
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const isDisabled = disabled || isSubmitting;

  const selected = options.find((option) => String(option.value) === String(field.value ?? ''));
  const filtered = useMemo(() => {
    const query = editing ? term.trim().toLowerCase() : '';
    const list = query
      ? options.filter(
          (option) =>
            option.label.toLowerCase().includes(query) ||
            String(option.hint ?? '').toLowerCase() === query,
        )
      : options;
    return { shown: list.slice(0, MAX_SHOWN), more: Math.max(list.length - MAX_SHOWN, 0) };
  }, [options, term, editing]);
  const matches = filtered.shown;

  const close = () => {
    setOpen(false);
    setEditing(false);
    setTerm('');
    setActiveIndex(-1);
  };

  const choose = (option) => {
    const changed = String(option.value) !== String(field.value ?? '');
    helpers.setValue(option.value);
    close();
    if (changed) onSelect?.(option);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, matches.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && (editing || activeIndex >= 0)) {
      // only after typing or arrowing: Enter on an untouched list must not pick its first row
      const option = matches[Math.max(activeIndex, 0)];
      if (!option) return;
      event.preventDefault();
      choose(option);
    } else if (event.key === 'Escape') {
      close();
    }
  };

  const activeOption = open ? matches[activeIndex] : undefined;
  const inputValue = editing ? term : selected ? displayValue(selected) : '';

  return (
    <Field
      id={id}
      label={label}
      required={required}
      error={error}
      helperText={helperText}
      className={containerClassName}
      hideLabel={hideLabel}
    >
      <div className={styles.wrapper} ref={wrapperRef}>
        <div
          className={clsx(
            inputStyles.control,
            error && inputStyles.invalid,
            isDisabled && inputStyles.disabled,
          )}
        >
          <Search size={16} className={inputStyles.leadingIcon} aria-hidden="true" />
          <input
            id={id}
            name={name}
            role="combobox"
            aria-expanded={open}
            // while the list is open, Escape closes it (not a surrounding dialog)
            data-owns-escape={open || undefined}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOption ? `${id}-option-${activeOption.value}` : undefined}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : helperText ? `${id}-helper` : undefined}
            aria-required={required}
            autoComplete="off"
            className={inputStyles.input}
            placeholder={selected ? displayValue(selected) : placeholder}
            value={inputValue}
            disabled={isDisabled}
            onChange={(event) => {
              setTerm(event.target.value);
              setEditing(true);
              setOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              close();
              helpers.setTouched(true);
            }}
          />
          {loading ? (
            <Spinner size="sm" className={inputStyles.trailing} />
          ) : (
            <ChevronDown
              size={16}
              className={clsx(styles.chevron, open && styles.chevronOpen)}
              aria-hidden="true"
            />
          )}
        </div>

        {open && (
          <FloatingList
            anchorRef={wrapperRef}
            id={listboxId}
            role="listbox"
            aria-label={label}
            className={listClassName}
          >
            {matches.length === 0 && (
              <li className={styles.empty} role="presentation">
                {loading ? 'Loading…' : emptyText}
              </li>
            )}
            {matches.map((option, index) => (
              // Mouse selection uses onMouseDown so it fires before the input blurs;
              // keyboard selection is handled by the combobox input.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={option.value}
                id={`${id}-option-${option.value}`}
                role="option"
                aria-selected={String(option.value) === String(field.value ?? '')}
                className={clsx(
                  styles.option,
                  index === activeIndex && styles.active,
                  String(option.value) === String(field.value ?? '') && styles.current,
                )}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <span>{option.label}</span>
                {option.hint ? (
                  <span className={styles.meta}>{option.hint}</span>
                ) : (
                  String(option.value) === String(field.value ?? '') && (
                    <Check size={15} className={styles.check} aria-hidden="true" />
                  )
                )}
              </li>
            ))}
            {filtered.more > 0 && (
              <li className={styles.more} role="presentation">
                {filtered.more} more · type to narrow the list
              </li>
            )}
          </FloatingList>
        )}
      </div>
    </Field>
  );
};

export default FormSearchSelect;
