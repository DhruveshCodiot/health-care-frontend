import { useCallback, useMemo, useState } from 'react';
import { APP_CONFIG } from '@/config/app.config';
import { compactObject } from '@/utils/helpers';
import { useDebounce } from './useDebounce';
import { usePagination } from './usePagination';

/**
 * State for a server-driven list screen: search, filters, sort and pagination.
 * `params` is ready to pass to a service `list()` call and is memoised, so it can be used
 * as an effect dependency. Changing search/filters/sort resets to page 1.
 *
 * @example
 * const query = useListQuery({ initialFilters: { status: '' }, initialSort: { field: 'name', order: 'asc' } });
 * useEffect(() => { fetchPatients(query.params); }, [fetchPatients, query.params]);
 */
export const useListQuery = ({
  initialFilters = {},
  initialSort = { field: null, order: 'asc' },
  initialLimit,
} = {}) => {
  const pagination = usePagination({ initialLimit });
  const { setPage } = pagination;
  const [search, setSearchState] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [sort, setSortState] = useState(initialSort);
  const debouncedSearch = useDebounce(search, APP_CONFIG.searchDebounceMs);

  const setSearch = useCallback(
    (value) => {
      setSearchState(value);
      setPage(1);
    },
    [setPage],
  );

  const setFilter = useCallback(
    (key, value) => {
      setFilters((current) => ({ ...current, [key]: value }));
      setPage(1);
    },
    [setPage],
  );

  const resetFilters = useCallback(() => {
    setFilters(initialFilters);
    setSearchState('');
    setPage(1);
    // initialFilters is treated as a constant
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setPage]);

  const setSort = useCallback(
    (field, order) => {
      setSortState({ field, order });
      setPage(1);
    },
    [setPage],
  );

  const params = useMemo(
    () =>
      compactObject({
        page: pagination.page,
        limit: pagination.limit,
        search: debouncedSearch.trim(),
        sortBy: sort.field,
        sortOrder: sort.field ? sort.order : undefined,
        ...filters,
      }),
    [pagination.page, pagination.limit, debouncedSearch, sort, filters],
  );

  const hasActiveFilters =
    Boolean(search) || Object.values(filters).some((value) => value !== '' && value != null);

  return {
    params,
    search,
    setSearch,
    filters,
    setFilter,
    resetFilters,
    hasActiveFilters,
    sort,
    setSort,
    page: pagination.page,
    limit: pagination.limit,
    setPage: pagination.setPage,
    setLimit: pagination.setLimit,
  };
};
