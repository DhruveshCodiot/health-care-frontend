import { useCallback, useMemo, useState } from 'react';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import { BREAKPOINTS, useMediaQuery } from '@/hooks/useMediaQuery';
import { sortBy } from '@/utils/helpers';
import Button from '../Button';
import { Checkbox } from '../Input';
import DropdownMenu from '../Dropdown';
import EmptyState from '../EmptyState';
import ErrorState from '../ErrorState';
import Pagination from '../Pagination';
import SearchInput from '../SearchInput';
import Skeleton from '../Skeleton';
import styles from './DataTable.module.css';

const getCellValue = (row, column) => (column.accessor ? column.accessor(row) : row[column.key]);
const renderCell = (row, column) =>
  column.render ? column.render(row) : (getCellValue(row, column) ?? '—');

/**
 * Reusable data table: column config, sorting, pagination, search, selection, bulk and
 * row actions, loading/empty/error states and a card layout on mobile.
 *
 * Server mode (default): pass `sort`/`onSort` and `pagination`/`onPageChange`; the parent
 * fetches data. Client mode: pass `clientSide` and the full `data` array.
 *
 * @param {{
 *   columns: Array<{ key: string, header: string, accessor?: (row) => any, render?: (row) => import('react').ReactNode,
 *     sortable?: boolean, align?: 'left'|'center'|'right', width?: string|number, hideOnMobile?: boolean, primary?: boolean }>,
 *   data: Array<object>, rowKey?: string|((row) => string),
 *   loading?: boolean, error?: { message: string }|null, onRetry?: () => void,
 *   title?: import('react').ReactNode, toolbar?: import('react').ReactNode, caption?: string,
 *   search?: { value: string, onChange: (v: string) => void, placeholder?: string },
 *   sort?: { field: string|null, order: 'asc'|'desc' }, onSort?: (field: string, order: 'asc'|'desc') => void,
 *   pagination?: { page: number, limit: number, total: number, totalPages?: number },
 *   onPageChange?: (page: number) => void, onLimitChange?: (limit: number) => void,
 *   clientSide?: boolean, pageSize?: number,
 *   selectable?: boolean, selectedIds?: Array<string>, onSelectionChange?: (ids: Array<string>) => void,
 *   bulkActions?: Array<{ key: string, label: string, icon?: any, variant?: string, onClick: (ids: Array<string>, rows: Array<object>) => void }>,
 *   rowActions?: (row) => Array<{ key: string, label: string, icon?: any, onClick: () => void, danger?: boolean, hidden?: boolean }>,
 *   onRowClick?: (row) => void,
 *   emptyState?: { icon?: any, title?: string, description?: string, action?: import('react').ReactNode },
 *   skeletonRows?: number,
 * }} props
 */
const DataTable = ({
  columns,
  data = [],
  rowKey = 'id',
  loading = false,
  error = null,
  onRetry,
  title,
  toolbar,
  caption,
  search,
  sort: controlledSort,
  onSort,
  pagination,
  onPageChange,
  onLimitChange,
  clientSide = false,
  pageSize = APP_CONFIG.pagination.defaultLimit,
  selectable = false,
  selectedIds: controlledSelectedIds,
  onSelectionChange,
  bulkActions = [],
  rowActions,
  onRowClick,
  emptyState = {},
  skeletonRows = 5,
  className,
}) => {
  const isMobile = useMediaQuery(BREAKPOINTS.mobile);
  const getKey = useCallback(
    (row) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey]),
    [rowKey],
  );

  // ----- client-side state (only used when `clientSide`) -----
  const [localSort, setLocalSort] = useState({ field: null, order: 'asc' });
  const [localPage, setLocalPage] = useState(1);
  const [localLimit, setLocalLimit] = useState(pageSize);
  const [localSearch, setLocalSearch] = useState('');
  const [localSelected, setLocalSelected] = useState([]);

  const sort = clientSide ? localSort : controlledSort;
  const selectedIds = controlledSelectedIds ?? localSelected;
  const setSelectedIds = onSelectionChange ?? setLocalSelected;
  const searchProps =
    clientSide && !search
      ? {
          value: localSearch,
          onChange: (v) => {
            setLocalSearch(v);
            setLocalPage(1);
          },
        }
      : search;

  const processed = useMemo(() => {
    if (!clientSide) return { rows: data, total: pagination?.total ?? data.length };
    const term = localSearch.trim().toLowerCase();
    let rows = term
      ? data.filter((row) =>
          columns.some((column) =>
            String(getCellValue(row, column) ?? '')
              .toLowerCase()
              .includes(term),
          ),
        )
      : data;
    if (localSort.field) {
      const column = columns.find((c) => c.key === localSort.field);
      const decorated = rows.map((row) => ({
        row,
        __sortValue: column ? getCellValue(row, column) : row[localSort.field],
      }));
      rows = sortBy(decorated, '__sortValue', localSort.order).map((entry) => entry.row);
    }
    const total = rows.length;
    const start = (localPage - 1) * localLimit;
    return { rows: rows.slice(start, start + localLimit), total };
  }, [clientSide, data, columns, localSearch, localSort, localPage, localLimit, pagination?.total]);

  const visibleRows = processed.rows;
  const pageInfo = clientSide
    ? { page: localPage, limit: localLimit, total: processed.total }
    : pagination;

  const handleSort = (column) => {
    if (!column.sortable) return;
    const order = sort?.field === column.key && sort.order === 'asc' ? 'desc' : 'asc';
    if (clientSide) {
      setLocalSort({ field: column.key, order });
      setLocalPage(1);
    } else onSort?.(column.key, order);
  };

  const handlePageChange = (page) => (clientSide ? setLocalPage(page) : onPageChange?.(page));
  const handleLimitChange = (limit) => {
    if (clientSide) {
      setLocalLimit(limit);
      setLocalPage(1);
    } else onLimitChange?.(limit);
  };

  // ----- selection -----
  const visibleKeys = visibleRows.map(getKey);
  const selectedOnPage = visibleKeys.filter((key) => selectedIds.includes(key));
  const allSelected = visibleKeys.length > 0 && selectedOnPage.length === visibleKeys.length;
  const someSelected = selectedOnPage.length > 0 && !allSelected;

  const toggleAll = () =>
    setSelectedIds(
      allSelected
        ? selectedIds.filter((id) => !visibleKeys.includes(id))
        : [...new Set([...selectedIds, ...visibleKeys])],
    );
  const toggleRow = (key) =>
    setSelectedIds(
      selectedIds.includes(key) ? selectedIds.filter((id) => id !== key) : [...selectedIds, key],
    );

  const selectedRows = data.filter((row) => selectedIds.includes(getKey(row)));
  const showInitialSkeleton = loading && visibleRows.length === 0;
  const refreshing = loading && visibleRows.length > 0;
  const hasActions = Boolean(rowActions);
  const colSpan = columns.length + (selectable ? 1 : 0) + (hasActions ? 1 : 0);

  const renderActions = (row) => {
    const actions = rowActions(row).filter((action) => !action.hidden);
    if (actions.length === 0) return null;
    if (actions.length <= 3 && !isMobile) {
      return (
        <div className={styles.actions}>
          {actions.map((action) => (
            <Button
              key={action.key}
              size="sm"
              variant="ghost"
              iconOnly
              icon={action.icon}
              aria-label={action.label}
              title={action.label}
              className={clsx(action.danger && styles.dangerAction)}
              onClick={(event) => {
                event.stopPropagation();
                action.onClick();
              }}
            />
          ))}
        </div>
      );
    }
    return (
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
      <div onClick={(event) => event.stopPropagation()}>
        <DropdownMenu
          label="Row actions"
          width={180}
          items={actions.map((action) => ({ ...action }))}
          trigger={({ triggerProps }) => (
            <Button
              size="sm"
              variant="ghost"
              iconOnly
              icon={MoreHorizontal}
              aria-label="Row actions"
              {...triggerProps}
            />
          )}
        />
      </div>
    );
  };

  const renderStateRow = (content) => (
    <tr>
      <td colSpan={colSpan} className={styles.stateCell}>
        {content}
      </td>
    </tr>
  );

  const emptyContent = (
    <EmptyState
      icon={emptyState.icon}
      title={emptyState.title ?? 'No records found'}
      description={emptyState.description ?? 'Try adjusting your search or filters.'}
      action={emptyState.action}
    />
  );
  const errorContent = <ErrorState message={error?.message} onRetry={onRetry} />;

  const renderSortIcon = (column) => {
    if (!column.sortable) return null;
    if (sort?.field !== column.key)
      return <ArrowUpDown size={13} className={styles.sortIdle} aria-hidden="true" />;
    return sort.order === 'asc' ? (
      <ArrowUp size={13} aria-hidden="true" />
    ) : (
      <ArrowDown size={13} aria-hidden="true" />
    );
  };

  return (
    <div className={clsx(styles.wrapper, className)}>
      {(title || toolbar || searchProps) && (
        <div className={styles.toolbar}>
          {title && <div className={styles.title}>{title}</div>}
          <div className={styles.toolbarControls}>
            {searchProps && (
              <SearchInput
                value={searchProps.value}
                onChange={searchProps.onChange}
                placeholder={searchProps.placeholder}
                className={styles.search}
              />
            )}
            {toolbar}
          </div>
        </div>
      )}

      {selectable && selectedIds.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="Bulk actions">
          <span>
            <strong>{selectedIds.length}</strong> selected
          </span>
          <div className={styles.bulkActions}>
            {bulkActions.map((action) => (
              <Button
                key={action.key}
                size="sm"
                variant={action.variant ?? 'outline'}
                icon={action.icon}
                onClick={() => action.onClick(selectedIds, selectedRows)}
              >
                {action.label}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      <div
        className={clsx(styles.body, refreshing && styles.refreshing)}
        aria-busy={loading || undefined}
      >
        {refreshing && (
          <div className={styles.progress} role="progressbar" aria-label="Refreshing" />
        )}

        {isMobile ? (
          <ul className={styles.cards}>
            {showInitialSkeleton &&
              Array.from({ length: 3 }, (_, index) => (
                <li key={index} className={styles.card}>
                  <Skeleton width="60%" height={16} />
                  <Skeleton count={3} />
                </li>
              ))}
            {!loading && error && <li>{errorContent}</li>}
            {!loading && !error && visibleRows.length === 0 && <li>{emptyContent}</li>}
            {!error &&
              visibleRows.map((row) => {
                const key = getKey(row);
                const primary = columns.find((c) => c.primary) ?? columns[0];
                return (
                  <li key={key} className={styles.card}>
                    <div className={styles.cardHeader}>
                      {selectable && (
                        <Checkbox
                          checked={selectedIds.includes(key)}
                          onChange={() => toggleRow(key)}
                          aria-label="Select row"
                        />
                      )}
                      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
                      <div
                        className={styles.cardPrimary}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                      >
                        {renderCell(row, primary)}
                      </div>
                      {hasActions && renderActions(row)}
                    </div>
                    <dl className={styles.cardFields}>
                      {columns
                        .filter((column) => column !== primary && !column.hideOnMobile)
                        .map((column) => (
                          <div key={column.key} className={styles.cardField}>
                            <dt>{column.header}</dt>
                            <dd>{renderCell(row, column)}</dd>
                          </div>
                        ))}
                    </dl>
                  </li>
                );
              })}
          </ul>
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table}>
              {caption && <caption className="sr-only">{caption}</caption>}
              <thead>
                <tr>
                  {selectable && (
                    <th scope="col" className={styles.checkboxCell}>
                      <Checkbox
                        checked={allSelected}
                        indeterminate={someSelected}
                        onChange={toggleAll}
                        aria-label="Select all rows on this page"
                        disabled={visibleRows.length === 0}
                      />
                    </th>
                  )}
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      style={{ width: column.width, textAlign: column.align }}
                      aria-sort={
                        sort?.field === column.key
                          ? sort.order === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : undefined
                      }
                    >
                      {column.sortable ? (
                        <button
                          type="button"
                          className={styles.sortButton}
                          onClick={() => handleSort(column)}
                        >
                          {column.header}
                          {renderSortIcon(column)}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  ))}
                  {hasActions && (
                    <th scope="col" className={styles.actionsHeader}>
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {showInitialSkeleton &&
                  Array.from({ length: skeletonRows }, (_, rowIndex) => (
                    <tr key={`skeleton-${rowIndex}`}>
                      {Array.from({ length: colSpan }, (__, cellIndex) => (
                        <td key={cellIndex}>
                          <Skeleton width={cellIndex === 0 ? '70%' : '85%'} />
                        </td>
                      ))}
                    </tr>
                  ))}
                {!loading && error && renderStateRow(errorContent)}
                {!loading && !error && visibleRows.length === 0 && renderStateRow(emptyContent)}
                {!error &&
                  visibleRows.map((row) => {
                    const key = getKey(row);
                    const selected = selectedIds.includes(key);
                    return (
                      <tr
                        key={key}
                        className={clsx(
                          onRowClick && styles.clickable,
                          selected && styles.selected,
                        )}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                      >
                        {selectable && (
                          <td
                            className={styles.checkboxCell}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <Checkbox
                              checked={selected}
                              onChange={() => toggleRow(key)}
                              aria-label="Select row"
                            />
                          </td>
                        )}
                        {columns.map((column) => (
                          <td key={column.key} style={{ textAlign: column.align }}>
                            {renderCell(row, column)}
                          </td>
                        ))}
                        {hasActions && <td className={styles.actionsCell}>{renderActions(row)}</td>}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pageInfo && pageInfo.total > 0 && !error && (
        <Pagination
          page={pageInfo.page}
          limit={pageInfo.limit}
          total={pageInfo.total}
          totalPages={pageInfo.totalPages}
          onPageChange={handlePageChange}
          onLimitChange={clientSide || onLimitChange ? handleLimitChange : undefined}
          disabled={loading}
        />
      )}
    </div>
  );
};

export default DataTable;
