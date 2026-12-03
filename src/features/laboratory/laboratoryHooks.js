import { useCallback, useEffect, useRef, useState } from 'react';
import { LAB_STATUS } from '@/constants/status';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useToast } from '@/hooks/useToast';
import { noop } from '@/utils/helpers';
import { laboratoryService } from './laboratoryService';
import { LAB_MESSAGES } from './laboratoryConstants';
import { buildLabOrderPayload, buildResultPayload } from './laboratoryUtils';

/** Re-run `refresh` when the page bumps `version` after a mutation (skips the initial mount). */
const useReloadOnChange = (version, refresh) => {
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    refresh();
    // Only the version should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
};

const SUMMARY_PARAMS = { days: 14 };

export const useLabSummary = (version = 0) => {
  const { data, loading, error, execute } = useApi(laboratoryService.getSummary, {
    immediate: true,
    params: SUMMARY_PARAMS,
  });
  const refresh = useCallback(() => execute(SUMMARY_PARAMS).catch(noop), [execute]);
  useReloadOnChange(version, refresh);
  return { summary: data, loading, error, refresh };
};

/**
 * Lab orders (server-side). `resulted` limits the list to completed/critical orders (Results tab).
 * @param {{ resulted?: boolean, version?: number }} options
 */
export const useLabOrders = ({ resulted = false, version = 0 } = {}) => {
  const query = useListQuery({
    initialFilters: { resulted: resulted ? 'true' : '', status: '', priority: '' },
    initialSort: { field: resulted ? 'completedAt' : 'orderedAt', order: 'desc' },
  });
  const { data, meta, loading, error, execute } = useApi(laboratoryService.orders.list, {
    immediate: true,
    params: query.params,
  });
  const refresh = useCallback(() => execute(query.params).catch(noop), [execute, query.params]);
  useReloadOnChange(version, refresh);
  const filtered = Boolean(query.search || query.filters.status || query.filters.priority);
  return { orders: data ?? [], meta, loading, error, refresh, query, filtered };
};

const ALL_TESTS = { limit: 100, sortBy: 'name', sortOrder: 'asc' };

/** Test catalogue (small - searched and paged client-side). */
export const useLabTests = () => {
  const { data, loading, error, execute } = useApi(laboratoryService.tests.list, {
    immediate: true,
    params: ALL_TESTS,
  });
  const refresh = useCallback(() => execute(ALL_TESTS).catch(noop), [execute]);
  return { tests: data ?? [], loading, error, refresh };
};

/** Everything the order form needs: patients, doctors and the test catalogue. */
export const useLabOrderLookups = () => {
  const lookups = useApi(laboratoryService.getLookups, { immediate: true });
  const catalogue = useLabTests();
  const { execute: loadLookups } = lookups;
  const { refresh: refreshTests } = catalogue;
  const retry = useCallback(() => {
    loadLookups().catch(noop);
    refreshTests();
  }, [loadLookups, refreshTests]);
  return {
    patients: lookups.data?.patients ?? [],
    doctors: lookups.data?.doctors ?? [],
    tests: catalogue.tests,
    loading: lookups.loading || catalogue.loading,
    error: lookups.error ?? catalogue.error,
    retry,
  };
};

/** Single order including its test definition (parameters + reference ranges). */
export const useLabOrder = (orderId) => {
  const { data, loading, error, execute } = useApi(laboratoryService.orders.getById, {
    immediate: Boolean(orderId),
    params: orderId,
  });
  const retry = useCallback(() => execute(orderId).catch(noop), [execute, orderId]);
  return { order: data, loading, error, retry };
};

/** Lab order writes with toasts. Rejections carry an AppError. */
export const useLabMutations = () => {
  const toast = useToast();
  const [pending, setPending] = useState(null);
  const { execute: createRequest } = useApi(laboratoryService.orders.create);
  const { execute: processRequest } = useApi(laboratoryService.orders.startProcessing);
  const { execute: resultRequest } = useApi(laboratoryService.orders.submitResult);
  const { execute: cancelRequest } = useApi(laboratoryService.orders.cancel);

  /** Track which order is busy and surface failures as a toast (non-form actions). */
  const track = useCallback(
    async (order, request) => {
      setPending(order.id);
      try {
        return await request();
      } catch (error) {
        toast.error(LAB_MESSAGES.ACTION_FAILED, error.message);
        throw error;
      } finally {
        setPending(null);
      }
    },
    [toast],
  );

  const createOrder = useCallback(
    async (values) => {
      const response = await createRequest(buildLabOrderPayload(values));
      toast.success(LAB_MESSAGES.ORDER_CREATED, `${response.data.id} · ${response.data.testName}`);
      return response.data;
    },
    [createRequest, toast],
  );

  const startProcessing = useCallback(
    (order) =>
      track(order, async () => {
        const response = await processRequest(order.id);
        toast.success(LAB_MESSAGES.PROCESSING, `${order.id} · ${order.testName}`);
        return response.data;
      }),
    [track, processRequest, toast],
  );

  const submitResult = useCallback(
    async (order, parameters, values) => {
      const response = await resultRequest(order.id, buildResultPayload(parameters, values));
      if (response.data.status === LAB_STATUS.CRITICAL) {
        toast.warning(LAB_MESSAGES.CRITICAL_RESULT, `${order.id} · ${order.patientName}`);
      } else {
        toast.success(LAB_MESSAGES.RESULT_SAVED, `${order.id} · ${order.testName}`);
      }
      return response.data;
    },
    [resultRequest, toast],
  );

  const cancelOrder = useCallback(
    (order) =>
      track(order, async () => {
        const response = await cancelRequest(order.id);
        toast.success(LAB_MESSAGES.CANCELLED, `${order.id} · ${order.testName}`);
        return response.data;
      }),
    [track, cancelRequest, toast],
  );

  return { createOrder, startProcessing, submitResult, cancelOrder, pendingOrderId: pending };
};
