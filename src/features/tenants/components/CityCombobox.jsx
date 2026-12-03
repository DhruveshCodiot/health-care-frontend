import { useEffect, useId, useRef, useState } from 'react';
import { useFormikContext } from 'formik';
import clsx from 'clsx';
import { CheckCircle2, MapPin } from 'lucide-react';
import { Field, Spinner } from '@/components/common';
import inputStyles from '@/components/common/Input/Input.module.css';
import { locationService } from '@/services/locationService';
import FloatingList from '@/components/form/FloatingList';
import styles from '@/components/form/SearchList.module.css';

const SEARCH_DELAY_MS = 250;
const EMPTY = Object.freeze([]);

/** Cities of a state matching `term` (debounced; nothing without a country and state). */
const useCitySearch = (countryCode, stateCode, term) => {
  const [state, setState] = useState({ key: '', cities: EMPTY, loading: false });
  const key = countryCode && stateCode ? `${countryCode}|${stateCode}|${term.trim()}` : '';

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, loading: true }));
      locationService
        .searchCities(countryCode, stateCode, {
          search: term.trim(),
          signal: controller.signal,
        })
        .then((cities) => setState({ key, cities, loading: false }))
        .catch(() => {
          if (!controller.signal.aborted) setState({ key, cities: EMPTY, loading: false });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, countryCode, stateCode, term]);

  if (!key) return { cities: EMPTY, loading: false };
  return {
    cities: state.key === key ? state.cities : EMPTY,
    loading: state.loading || state.key !== key,
  };
};

/**
 * City of a clinic address (WAI-ARIA combobox). Suggests the cities of the chosen state from
 * the API; picking one stores its name in `name` and its id in `idName`. A city that isn't in
 * the list can still be typed: it is saved by name, without an id.
 *
 * @param {{ name?: string, idName?: string, stateName?: string, label?: string, countryCode?: string,
 *   required?: boolean, disabled?: boolean }} props
 */
const CityCombobox = ({
  name = 'clinicCity',
  idName = 'clinicCityId',
  stateName = 'clinicState',
  label = 'City',
  countryCode,
  required = false,
  disabled = false,
}) => {
  const { values, setFieldValue, setFieldTouched, getFieldMeta, submitCount, isSubmitting } =
    useFormikContext();
  const id = useId();
  const listboxId = `${id}-listbox`;
  const wrapperRef = useRef(null);
  const text = values[name] ?? '';
  const cityId = values[idName];
  const stateCode = values[stateName];
  const meta = getFieldMeta(name);
  const error = (meta.touched || submitCount > 0) && meta.error ? meta.error : undefined;
  const isDisabled = disabled || isSubmitting;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const { cities, loading } = useCitySearch(countryCode, open ? stateCode : '', text);
  const fromList = cityId !== '' && cityId !== null && cityId !== undefined;

  const choose = (city) => {
    setFieldValue(name, city.name);
    setFieldValue(idName, city.id);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleChange = (event) => {
    setFieldValue(name, event.target.value);
    if (fromList) setFieldValue(idName, '');
    setOpen(true);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, cities.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && cities[activeIndex]) {
      event.preventDefault();
      choose(cities[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const handleBlur = () => {
    setOpen(false);
    setFieldTouched(name, true);
  };

  const activeId =
    open && cities[activeIndex] ? `${id}-option-${cities[activeIndex].id}` : undefined;
  let emptyText = null;
  if (!stateCode) emptyText = 'Choose the state first to see its cities';
  else if (loading) emptyText = 'Searching…';
  else if (cities.length === 0)
    emptyText = text.trim()
      ? `No city matches. “${text.trim()}” is saved as typed.`
      : 'No cities found for this state';

  return (
    <Field
      id={id}
      label={label}
      required={required}
      error={error}
      helperText={fromList ? 'From the city list' : undefined}
    >
      <div className={styles.wrapper} ref={wrapperRef}>
        <div
          className={clsx(
            inputStyles.control,
            error && inputStyles.invalid,
            isDisabled && inputStyles.disabled,
          )}
        >
          <MapPin size={16} className={inputStyles.leadingIcon} aria-hidden="true" />
          <input
            id={id}
            name={name}
            role="combobox"
            aria-expanded={open}
            // while the list is open, Escape closes it (not a surrounding dialog)
            data-owns-escape={open || undefined}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : fromList ? `${id}-helper` : undefined}
            aria-required={required}
            autoComplete="off"
            className={inputStyles.input}
            placeholder={stateCode ? 'Search or type the city' : 'Choose the state first'}
            value={text}
            disabled={isDisabled}
            onChange={handleChange}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
          />
          {loading && open && <Spinner size="sm" className={inputStyles.trailing} />}
          {!(loading && open) && fromList && (
            <CheckCircle2 size={16} className={styles.picked} aria-hidden="true" />
          )}
        </div>

        {open && (
          <FloatingList anchorRef={wrapperRef} id={listboxId} role="listbox" aria-label="Cities">
            {emptyText && cities.length === 0 && (
              <li className={styles.empty} role="presentation">
                {emptyText}
              </li>
            )}
            {cities.map((city, index) => (
              // Mouse selection uses onMouseDown so it fires before the input blurs;
              // keyboard selection is handled by the combobox input.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={city.id}
                id={`${id}-option-${city.id}`}
                role="option"
                aria-selected={index === activeIndex || String(city.id) === String(cityId)}
                className={clsx(styles.option, index === activeIndex && styles.active)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(city)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                {city.name}
                <span className={styles.meta}>{city.stateCode}</span>
              </li>
            ))}
          </FloatingList>
        )}
      </div>
    </Field>
  );
};

export default CityCombobox;
