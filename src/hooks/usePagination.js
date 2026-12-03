import { useCallback, useMemo, useState } from 'react';
import { APP_CONFIG } from '@/config/app.config';

export const usePagination = ({
  initialPage = APP_CONFIG.pagination.defaultPage,
  initialLimit = APP_CONFIG.pagination.defaultLimit,
} = {}) => {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimitState] = useState(initialLimit);

  const setLimit = useCallback((nextLimit) => {
    setLimitState(nextLimit);
    setPage(1);
  }, []);

  const reset = useCallback(() => {
    setPage(initialPage);
    setLimitState(initialLimit);
  }, [initialPage, initialLimit]);

  const params = useMemo(() => ({ page, limit }), [page, limit]);

  return { page, limit, setPage, setLimit, reset, params };
};
