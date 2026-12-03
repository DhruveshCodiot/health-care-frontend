import { useMemo } from 'react';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import { formatNumber } from '@/utils/formatCurrency';
import { ELLIPSIS, getPageItems } from './getPageItems';
import styles from './Pagination.module.css';

/**
 * @param {{ page: number, limit: number, total: number, totalPages?: number, onPageChange: (page: number) => void, onLimitChange?: (limit: number) => void, disabled?: boolean }} props
 */
const Pagination = ({
  page,
  limit,
  total,
  totalPages: providedTotalPages,
  onPageChange,
  onLimitChange,
  disabled,
  className,
}) => {
  const totalPages = providedTotalPages ?? Math.max(1, Math.ceil(total / limit));
  const items = useMemo(() => getPageItems(page, totalPages), [page, totalPages]);
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <nav className={clsx(styles.pagination, className)} aria-label="Pagination">
      <div className={styles.summary}>
        <span>
          Showing <strong>{formatNumber(from)}</strong>–<strong>{formatNumber(to)}</strong> of{' '}
          <strong>{formatNumber(total)}</strong>
        </span>
        {onLimitChange && (
          <label className={styles.limit}>
            <span className="sr-only">Rows per page</span>
            <select
              value={limit}
              onChange={(event) => onLimitChange(Number(event.target.value))}
              disabled={disabled}
            >
              {APP_CONFIG.pagination.limitOptions.map((option) => (
                <option key={option} value={option}>
                  {option} / page
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className={styles.pages}>
        <button
          type="button"
          className={styles.pageButton}
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        {items.map((item, index) =>
          item === ELLIPSIS ? (
            <span key={`ellipsis-${index}`} className={styles.ellipsis} aria-hidden="true">
              {ELLIPSIS}
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={clsx(styles.pageButton, item === page && styles.current)}
              onClick={() => onPageChange(item)}
              disabled={disabled}
              aria-label={`Page ${item}`}
              aria-current={item === page ? 'page' : undefined}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          className={styles.pageButton}
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
};

export default Pagination;
