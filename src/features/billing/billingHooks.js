import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { useCrud } from '@/hooks/useCrud';
import { normalizeError } from '@/utils/error';
import { billingService, paymentService } from './billingService';
import { invoiceCrud } from './billingSlice';

const EMPTY_LIST = [];

/**
 * Invoices live in Redux (`state.billing`) because the dashboard, patient profile and
 * billing screens share them. Mutations resolve with the API envelope or reject with an AppError.
 */
export const useInvoices = () => {
  const crud = useCrud(invoiceCrud);
  const { refresh, fetchById } = crud;

  /** Record a payment, then re-sync the list (and the open invoice) with the server. */
  const recordPayment = useCallback(
    async (invoiceId, payload, { reloadSelected = false } = {}) => {
      try {
        const response = await billingService.recordPayment(invoiceId, payload);
        refresh();
        if (reloadSelected) fetchById(invoiceId);
        return response;
      } catch (error) {
        throw normalizeError(error);
      }
    },
    [refresh, fetchById],
  );

  return {
    invoices: crud.items,
    meta: crud.meta,
    loading: crud.listLoading,
    loaded: crud.listLoaded,
    error: crud.listError,
    selectedInvoice: crud.selected,
    selectedLoading: crud.selectedLoading,
    selectedError: crud.selectedError,
    mutating: crud.mutating,
    fetchInvoices: crud.fetchList,
    fetchInvoice: crud.fetchById,
    createInvoice: crud.create,
    updateInvoice: crud.update,
    deleteInvoice: crud.remove,
    clearSelectedInvoice: crud.clearSelected,
    recordPayment,
    refresh,
  };
};

/** Splits a `useApi` result into first-load vs background-refresh flags. */
const withLoadingFlags = (api) => ({
  ...api,
  initialLoading: api.loading && api.data === null,
  refreshing: api.loading && api.data !== null,
});

/** KPI summary, trend and breakdowns for the billing overview, re-fetched when `range` changes. */
export const useBillingOverview = (range) => {
  const api = withLoadingFlags(
    useApi(billingService.getOverview, { immediate: true, params: { range } }),
  );
  const { execute } = api;
  const reload = useCallback(() => execute({ range }).catch(() => {}), [execute, range]);
  return {
    overview: api.data,
    loading: api.initialLoading,
    refreshing: api.refreshing,
    error: api.error,
    reload,
  };
};

/** Small client-side collections for the overview tabs, loaded only when their tab is opened. */
const useLazyList = (apiFn, enabled, params) => {
  const api = withLoadingFlags(useApi(apiFn, { immediate: enabled, params }));
  const { execute } = api;
  const reload = useCallback(() => execute(params).catch(() => {}), [execute, params]);
  return {
    items: api.data ?? EMPTY_LIST,
    total: api.meta?.total ?? 0,
    loading: api.loading,
    error: api.error,
    reload,
  };
};

const TAB_LIST_PARAMS = Object.freeze({ limit: 200 });

export const useOutstandingInvoices = (enabled) =>
  useLazyList(billingService.getOutstanding, enabled, TAB_LIST_PARAMS);
export const useInsuranceClaims = (enabled) =>
  useLazyList(billingService.getInsuranceClaims, enabled, TAB_LIST_PARAMS);
export const useRefunds = (enabled) =>
  useLazyList(billingService.getRefunds, enabled, TAB_LIST_PARAMS);

/** Patient / department options for invoice forms and filters. */
export const useBillingLookups = () => {
  const { data, loading, error } = useApi(billingService.getLookups, { immediate: true });
  return useMemo(() => {
    const patients = data?.patients ?? EMPTY_LIST;
    const departments = data?.departments ?? EMPTY_LIST;
    return {
      patients,
      patientOptions: patients.map((patient) => ({
        value: patient.id,
        label: `${patient.name} (${patient.id})`,
      })),
      departmentOptions: departments.map((department) => ({
        value: department.id,
        label: department.name,
      })),
      loading,
      error,
    };
  }, [data, loading, error]);
};

/** Payments recorded against a single invoice (details drawer). */
export const useInvoicePayments = (invoiceId) => {
  const params = useMemo(
    () => ({ invoiceId, limit: 50, sortBy: 'paidAt', sortOrder: 'desc' }),
    [invoiceId],
  );
  const api = useApi(paymentService.list, { immediate: Boolean(invoiceId), params });
  const { execute } = api;
  const reload = useCallback(() => execute(params).catch(() => {}), [execute, params]);
  return { payments: api.data ?? EMPTY_LIST, loading: api.loading, error: api.error, reload };
};

/** A single invoice (Redux `selected`) plus its payment history, for the details drawer. */
export const useInvoiceDetails = (invoiceId) => {
  const crud = useCrud(invoiceCrud);
  const { fetchById, selected } = crud;

  useEffect(() => {
    if (invoiceId) fetchById(invoiceId);
  }, [invoiceId, fetchById]);

  const reload = useCallback(() => {
    if (invoiceId) fetchById(invoiceId);
  }, [invoiceId, fetchById]);

  const {
    payments,
    loading: paymentsLoading,
    reload: reloadPayments,
  } = useInvoicePayments(invoiceId);

  return {
    invoice: invoiceId && selected?.id === invoiceId ? selected : null,
    loading: crud.selectedLoading,
    error: crud.selectedError,
    reload,
    payments,
    paymentsLoading,
    reloadPayments,
  };
};

/** Server-driven payments list; pass `useListQuery().params`. */
export const usePayments = (params) => {
  const api = withLoadingFlags(useApi(paymentService.list, { immediate: true, params }));
  const { execute } = api;
  const reload = useCallback(() => execute(params).catch(() => {}), [execute, params]);
  return {
    payments: api.data ?? EMPTY_LIST,
    meta: api.meta,
    loading: api.loading,
    error: api.error,
    reload,
  };
};

/**
 * Row selection that survives pagination: remembers the selected rows themselves
 * (not just ids) so bulk actions such as CSV export include rows from other pages.
 */
export const useRowSelection = (rows) => {
  const [selection, setSelection] = useState({});

  const onSelectionChange = useCallback(
    (ids) =>
      setSelection((previous) =>
        Object.fromEntries(
          ids
            .map((id) => [id, previous[id] ?? rows.find((row) => row.id === id)])
            .filter(([, row]) => row),
        ),
      ),
    [rows],
  );
  const clear = useCallback(() => setSelection({}), []);
  const deselect = useCallback(
    (id) =>
      setSelection((previous) => {
        if (!(id in previous)) return previous;
        const { [id]: _removed, ...rest } = previous;
        return rest;
      }),
    [],
  );

  const selectedIds = useMemo(() => Object.keys(selection), [selection]);
  const selectedRows = useMemo(() => Object.values(selection), [selection]);

  return { selectedIds, selectedRows, onSelectionChange, clear, deselect };
};

export const usePaymentSummary = () => {
  const api = useApi(billingService.getPaymentSummary, { immediate: true });
  const { execute } = api;
  const reload = useCallback(() => execute().catch(() => {}), [execute]);
  return { summary: api.data, loading: api.loading && !api.data, error: api.error, reload };
};
