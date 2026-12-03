import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useToast } from '@/hooks/useToast';
import { MESSAGES } from '@/constants/messages';
import { noop } from '@/utils/helpers';
import { pharmacyService } from './pharmacyService';
import { INVENTORY_VIEW, MEDICINE_ENTITY, PHARMACY_MESSAGES } from './pharmacyConstants';
import { buildMedicinePayload, buildRestockPayload } from './pharmacyUtils';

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

const VIEW_SORT = {
  [INVENTORY_VIEW.LOW_STOCK]: { field: 'stock', order: 'asc' },
  [INVENTORY_VIEW.EXPIRED]: { field: 'expiryDate', order: 'asc' },
};

export const usePharmacySummary = (version = 0) => {
  const { data, loading, error, execute } = useApi(pharmacyService.getSummary, { immediate: true });
  const refresh = useCallback(() => execute().catch(noop), [execute]);
  useReloadOnChange(version, refresh);
  return { summary: data, loading, error, refresh };
};

/**
 * Medicine inventory list. `view` narrows to low-stock or expired stock on the server.
 * @param {{ view?: string, version?: number }} options
 */
export const useMedicineList = ({ view = INVENTORY_VIEW.ALL, version = 0 } = {}) => {
  const query = useListQuery({
    initialFilters: { view, category: '', stockStatus: '' },
    initialSort: VIEW_SORT[view] ?? { field: 'name', order: 'asc' },
  });
  const { data, meta, loading, error, execute } = useApi(pharmacyService.medicines.list, {
    immediate: true,
    params: query.params,
  });
  const refresh = useCallback(() => execute(query.params).catch(noop), [execute, query.params]);
  useReloadOnChange(version, refresh);
  return { medicines: data ?? [], meta, loading, error, refresh, query };
};

export const usePrescriptionList = ({ version = 0 } = {}) => {
  const query = useListQuery({
    initialFilters: { status: '' },
    initialSort: { field: 'prescribedAt', order: 'desc' },
  });
  const { data, meta, loading, error, execute } = useApi(pharmacyService.prescriptions.list, {
    immediate: true,
    params: query.params,
  });
  const refresh = useCallback(() => execute(query.params).catch(noop), [execute, query.params]);
  useReloadOnChange(version, refresh);
  return { prescriptions: data ?? [], meta, loading, error, refresh, query };
};

const ALL_SUPPLIERS = { limit: 100, sortBy: 'name', sortOrder: 'asc' };

/** Supplier directory (small list - filtered and paged client-side). */
export const useSuppliers = () => {
  const { data, loading, error, execute } = useApi(pharmacyService.suppliers.list, {
    immediate: true,
    params: ALL_SUPPLIERS,
  });
  const refresh = useCallback(() => execute(ALL_SUPPLIERS).catch(noop), [execute]);
  return { suppliers: data ?? [], loading, error, refresh };
};

/** Medicine CRUD + restock. Each call resolves with the record or rejects with an AppError. */
export const useMedicineMutations = () => {
  const toast = useToast();
  const { execute: createRequest } = useApi(pharmacyService.medicines.create);
  const { execute: updateRequest } = useApi(pharmacyService.medicines.update);
  const { execute: removeRequest, loading: removing } = useApi(pharmacyService.medicines.remove);
  const { execute: restockRequest } = useApi(pharmacyService.medicines.restock);

  const save = useCallback(
    async (medicine, values) => {
      const payload = buildMedicinePayload(values);
      const response = medicine
        ? await updateRequest(medicine.id, payload)
        : await createRequest(payload);
      toast.success(
        medicine ? MESSAGES.UPDATED(MEDICINE_ENTITY) : MESSAGES.CREATED(MEDICINE_ENTITY),
        response.data.name,
      );
      return response.data;
    },
    [createRequest, updateRequest, toast],
  );

  const remove = useCallback(
    async (medicine) => {
      try {
        await removeRequest(medicine.id);
        toast.success(MESSAGES.DELETED(MEDICINE_ENTITY), medicine.name);
      } catch (error) {
        toast.error(PHARMACY_MESSAGES.DELETE_FAILED, error.message);
        throw error;
      }
    },
    [removeRequest, toast],
  );

  const restock = useCallback(
    async (medicine, values) => {
      const payload = buildRestockPayload(values);
      const response = await restockRequest(medicine.id, payload);
      toast.success(PHARMACY_MESSAGES.RESTOCKED, `${medicine.name}: +${payload.quantity} units`);
      return response.data;
    },
    [restockRequest, toast],
  );

  return { save, remove, restock, removing };
};

export const usePrescriptionActions = () => {
  const toast = useToast();
  const [dispensingId, setDispensingId] = useState(null);
  const { execute: dispenseRequest } = useApi(pharmacyService.prescriptions.dispense);

  const dispense = useCallback(
    async (prescription) => {
      setDispensingId(prescription.id);
      try {
        const response = await dispenseRequest(prescription.id);
        toast.success(
          PHARMACY_MESSAGES.DISPENSED,
          `${prescription.id} · ${prescription.patientName}`,
        );
        return response.data;
      } catch (error) {
        toast.error(PHARMACY_MESSAGES.DISPENSE_FAILED, error.message);
        throw error;
      } finally {
        setDispensingId(null);
      }
    },
    [dispenseRequest, toast],
  );

  return { dispense, dispensingId };
};
