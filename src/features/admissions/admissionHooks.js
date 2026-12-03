import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ADMISSION_STATUS, BED_STATUS } from '@/constants/status';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useToast } from '@/hooks/useToast';
import { noop } from '@/utils/helpers';
import { bedService } from '@/features/beds/bedService';
import { admissionService } from './admissionService';
import { ADMISSION_MESSAGES } from './admissionConstants';
import {
  buildAdmissionPayload,
  buildDischargePayload,
  buildTransferPayload,
} from './admissionUtils';

/**
 * Re-run `refresh` whenever `version` changes after mount. Pages bump a version number after a
 * mutation so the visible list re-fetches without lifting its query state.
 */
export const useReloadOnChange = (version, refresh) => {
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

export const useAdmissionSummary = (version = 0) => {
  const { data, loading, error, execute } = useApi(admissionService.getSummary, {
    immediate: true,
  });
  const refresh = useCallback(() => execute().catch(noop), [execute]);
  useReloadOnChange(version, refresh);
  return { summary: data, loading, error, refresh };
};

/**
 * Server-driven admission list (search, filters, sort, pagination).
 * @param {{ status: string, version?: number }} options
 */
export const useAdmissionList = ({ status, version = 0 }) => {
  const query = useListQuery({
    initialFilters: { status, departmentId: '', admissionType: '' },
    initialSort: {
      field: status === ADMISSION_STATUS.DISCHARGED ? 'dischargedAt' : 'admittedAt',
      order: 'desc',
    },
  });
  const { data, meta, loading, error, execute } = useApi(admissionService.list, {
    immediate: true,
    params: query.params,
  });
  const refresh = useCallback(() => execute(query.params).catch(noop), [execute, query.params]);
  useReloadOnChange(version, refresh);

  return { admissions: data ?? [], meta, loading, error, refresh, query };
};

export const useTransferList = ({ version = 0 } = {}) => {
  const query = useListQuery({
    initialFilters: { toDepartmentId: '' },
    initialSort: { field: 'transferredAt', order: 'desc' },
  });
  const { data, meta, loading, error, execute } = useApi(admissionService.listTransfers, {
    immediate: true,
    params: query.params,
  });
  const refresh = useCallback(() => execute(query.params).catch(noop), [execute, query.params]);
  useReloadOnChange(version, refresh);

  return { transfers: data ?? [], meta, loading, error, refresh, query };
};

/** Patients (without an active admission), doctors and bedded departments. */
export const useAdmissionLookups = () => {
  const { data, loading, error, execute } = useApi(admissionService.getLookups, {
    immediate: true,
  });
  const retry = useCallback(() => execute().catch(noop), [execute]);
  return {
    patients: data?.patients ?? [],
    doctors: data?.doctors ?? [],
    departments: data?.departments ?? [],
    loading,
    error,
    retry,
  };
};

/** Free beds in a department, for the admission and transfer forms. */
export const useAvailableBeds = (departmentId, { excludeBedId } = {}) => {
  const params = useMemo(
    () => ({
      departmentId,
      status: BED_STATUS.AVAILABLE,
      limit: 500,
      sortBy: 'number',
      sortOrder: 'asc',
    }),
    [departmentId],
  );
  const enabled = Boolean(departmentId);
  const { data, loading, error, execute } = useApi(bedService.list, { immediate: enabled, params });
  const retry = useCallback(() => execute(params).catch(noop), [execute, params]);
  const beds = useMemo(
    () => (enabled ? (data ?? []).filter((bed) => bed.id !== excludeBedId) : []),
    [enabled, data, excludeBedId],
  );
  return { beds, loading: enabled && loading, error: enabled ? error : null, retry };
};

/**
 * Admission write operations. Each resolves with the updated record and rejects with an
 * AppError so forms can map field errors (`applyApiErrorsToForm`).
 */
export const useAdmissionMutations = () => {
  const toast = useToast();
  const { execute: create } = useApi(admissionService.create);
  const { execute: dischargeRequest } = useApi(admissionService.discharge);
  const { execute: transferRequest } = useApi(admissionService.transfer);

  const admit = useCallback(
    async (values) => {
      const response = await create(buildAdmissionPayload(values));
      toast.success(
        ADMISSION_MESSAGES.ADMITTED,
        `${response.data.patientName} → ${response.data.bedNumber}`,
      );
      return response.data;
    },
    [create, toast],
  );

  const discharge = useCallback(
    async (admission, values) => {
      const response = await dischargeRequest(admission.id, buildDischargePayload(values));
      toast.success(
        ADMISSION_MESSAGES.DISCHARGED,
        `${admission.patientName} · bed ${admission.bedNumber} sent for cleaning`,
      );
      return response.data;
    },
    [dischargeRequest, toast],
  );

  const transfer = useCallback(
    async (admission, values) => {
      const response = await transferRequest(admission.id, buildTransferPayload(values));
      const { transfer: record } = response.data;
      toast.success(
        ADMISSION_MESSAGES.TRANSFERRED,
        `${record.patientName}: ${record.fromBedNumber} → ${record.toBedNumber}`,
      );
      return response.data;
    },
    [transferRequest, toast],
  );

  return { admit, discharge, transfer };
};
