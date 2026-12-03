import { useCallback, useMemo, useState } from 'react';
import { APP_CONFIG } from '@/config/app.config';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { useToast } from '@/hooks/useToast';
import { compactObject, noop } from '@/utils/helpers';
import { buildAdmissionPayload } from '@/features/admissions/admissionUtils';
import { bedService } from './bedService';
import { BED_MESSAGES } from './bedConstants';
import { groupBedsByWard } from './bedUtils';

/** The bed map shows every matching bed at once (largest hospitals stay well under this). */
const MAP_LIMIT = 1000;

const INITIAL_FILTERS = { departmentId: '', status: '', type: '' };

export const useBedSummary = () => {
  const { data, loading, error, execute } = useApi(bedService.summary, { immediate: true });
  const refresh = useCallback(() => execute().catch(noop), [execute]);
  return { summary: data, loading, error, refresh };
};

/** Filterable bed map, grouped ward -> room. */
export const useBedMap = () => {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, APP_CONFIG.searchDebounceMs);

  const params = useMemo(
    () => compactObject({ ...filters, search: debouncedSearch.trim(), limit: MAP_LIMIT }),
    [filters, debouncedSearch],
  );
  const { data, loading, error, execute } = useApi(bedService.list, { immediate: true, params });
  const refresh = useCallback(() => execute(params).catch(noop), [execute, params]);

  const beds = useMemo(() => data ?? [], [data]);
  const wards = useMemo(() => groupBedsByWard(beds), [beds]);

  const setFilter = useCallback(
    (key, value) => setFilters((current) => ({ ...current, [key]: value })),
    [],
  );
  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setSearch('');
  }, []);
  const hasActiveFilters = Boolean(search) || Object.values(filters).some(Boolean);

  return {
    beds,
    wards,
    loading,
    error,
    refresh,
    filters,
    setFilter,
    search,
    setSearch,
    resetFilters,
    hasActiveFilters,
  };
};

/** Bed write operations with toasts. Rejections carry an AppError. */
export const useBedActions = () => {
  const toast = useToast();
  const [pendingStatus, setPendingStatus] = useState(null);
  const { execute: updateStatusRequest } = useApi(bedService.updateStatus);
  const { execute: assignRequest } = useApi(bedService.assign);

  const updateStatus = useCallback(
    async (bed, status) => {
      setPendingStatus(status);
      try {
        const response = await updateStatusRequest(bed.id, { status });
        toast.success(BED_MESSAGES.STATUS_UPDATED(bed.number, status));
        return response.data;
      } catch (error) {
        toast.error(BED_MESSAGES.UPDATE_FAILED, error.message);
        throw error;
      } finally {
        setPendingStatus(null);
      }
    },
    [updateStatusRequest, toast],
  );

  const assign = useCallback(
    async (bed, values) => {
      const {
        bedId: _bedId,
        departmentId: _departmentId,
        ...payload
      } = buildAdmissionPayload(values);
      const response = await assignRequest(bed.id, payload);
      toast.success(
        BED_MESSAGES.ASSIGNED,
        `${response.data.admission.patientName} → ${bed.number}`,
      );
      return response.data;
    },
    [assignRequest, toast],
  );

  return { updateStatus, assign, pendingStatus };
};
