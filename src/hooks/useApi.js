import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeError } from '@/utils/error';
import { useMounted } from './useMounted';

/**
 * Local (non-Redux) request state for a single service call.
 *
 * @example
 * const { data, meta, loading, error, execute } = useApi(departmentService.list, {
 *   immediate: true,
 *   params: { page: 1 },
 * });
 *
 * @param {(...args: any[]) => Promise<{ data: any, meta?: object, message?: string }>} apiFn service function
 * @param {{ immediate?: boolean, params?: any, initialData?: any, onSuccess?: Function, onError?: Function }} [options]
 * @returns {{ data: any, meta: object|null, loading: boolean, error: import('@/utils/error').AppError|null, execute: (...args) => Promise<any>, reset: () => void, setData: Function }}
 */
export const useApi = (apiFn, options = {}) => {
  const { immediate = false, params, initialData = null, onSuccess, onError } = options;
  const [data, setData] = useState(initialData);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);
  const isMounted = useMounted();
  const requestIdRef = useRef(0);

  // Keep latest callbacks without retriggering effects.
  const callbacksRef = useRef({ apiFn, onSuccess, onError });
  callbacksRef.current = { apiFn, onSuccess, onError };

  const execute = useCallback(
    async (...args) => {
      const requestId = ++requestIdRef.current;
      setLoading(true);
      setError(null);
      try {
        const response = await callbacksRef.current.apiFn(...args);
        if (isMounted() && requestId === requestIdRef.current) {
          setData(response?.data ?? null);
          setMeta(response?.meta ?? null);
          callbacksRef.current.onSuccess?.(response?.data, response);
        }
        return response;
      } catch (rawError) {
        const appError = normalizeError(rawError);
        if (isMounted() && requestId === requestIdRef.current) {
          setError(appError);
          callbacksRef.current.onError?.(appError);
        }
        throw appError;
      } finally {
        if (isMounted() && requestId === requestIdRef.current) setLoading(false);
      }
    },
    [isMounted],
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setData(initialData);
    setMeta(null);
    setError(null);
    setLoading(false);
    // initialData is intentionally captured once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const paramsKey = JSON.stringify(params ?? null);

  useEffect(() => {
    if (!immediate) return;
    execute(...(params === undefined ? [] : [params])).catch(() => {
      /* surfaced through `error` */
    });
    // Re-run when the serialised params change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [immediate, execute, paramsKey]);

  return { data, meta, loading, error, execute, reset, setData };
};
