import { forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import Input from '../Input';
import styles from './SearchInput.module.css';

/**
 * Controlled search box with clear button. Debounce in the consumer
 * (`useListQuery` / `useDebounce`) so typing stays responsive.
 */
const SearchInput = forwardRef(
  (
    { value, onChange, placeholder = 'Search…', label = 'Search', loading, className, ...rest },
    ref,
  ) => (
    <Input
      ref={ref}
      type="search"
      icon={Search}
      label={label}
      hideLabel
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      containerClassName={className}
      loading={loading}
      className={styles.input}
      trailing={
        value ? (
          <button
            type="button"
            className={styles.clear}
            onClick={() => onChange('')}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        ) : null
      }
      {...rest}
    />
  ),
);

SearchInput.displayName = 'SearchInput';

export default SearchInput;
