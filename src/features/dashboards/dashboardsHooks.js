import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { DASHBOARD_REFRESH_MS } from './dashboardConstants';
import { dashboardsService } from './dashboardsService';

/**
 * Loads a role dashboard and keeps it fresh in the background.
 *
 * @param {string} type one of DASHBOARD_TYPES
 * @param {object} [params] query params (memoise or pass primitives - serialised for change detection)
 * @param {{ refreshInterval?: number|0 }} [options] 0 disables auto-refresh
 * @returns {{ data: any, loading: boolean, refreshing: boolean, error: object|null, lastUpdated: string|null, reload: () => Promise<void> }}
 */
export const useRoleDashboard = (
  type,
  params,
  { refreshInterval = DASHBOARD_REFRESH_MS.DEFAULT } = {},
) => {
  const { data, loading, error, execute } = useApi(dashboardsService.getDashboard);
  const [lastUpdated, setLastUpdated] = useState(null);
  const paramsKey = JSON.stringify(params ?? {});

  const reload = useCallback(
    () =>
      execute(type, JSON.parse(paramsKey))
        .then(() => setLastUpdated(new Date().toISOString()))
        .catch(() => {
          /* surfaced through `error` */
        }),
    [execute, type, paramsKey],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    if (!refreshInterval) return undefined;
    const timer = setInterval(reload, refreshInterval);
    return () => clearInterval(timer);
  }, [reload, refreshInterval]);

  return {
    data,
    loading: loading && !data,
    refreshing: loading && Boolean(data),
    error,
    lastUpdated,
    reload,
  };
};
