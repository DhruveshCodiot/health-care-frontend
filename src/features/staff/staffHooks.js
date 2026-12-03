import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useToast } from '@/hooks/useToast';
import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { exportToCsv, noop } from '@/utils/helpers';
import { STAFF_EXPORT_LIMIT, staffService } from './staffService';
import { SHIFT_META } from './staffConstants';
import {
  STAFF_CSV_COLUMNS,
  buildExportFilename,
  toStaffFormValues,
  toStaffPayload,
} from './staffHelpers';

/** Staff are screen-local data (not in Redux): list, stats and mutations use `useApi`. */
const EMPTY = Object.freeze([]);
const ENTITY = 'Staff member';
const INITIAL_FILTERS = Object.freeze({ role: '', departmentId: '', shift: '', status: '' });

/** Headcount KPIs for the StatCards. */
export const useStaffStats = () => {
  const { data, loading, error, execute } = useApi(staffService.getStats, { immediate: true });
  const currentShift = data?.currentShift ? SHIFT_META[data.currentShift] : null;
  return {
    stats: data,
    currentShift,
    loading: loading && !data,
    error,
    reload: useCallback(() => execute().catch(noop), [execute]),
  };
};

/**
 * Staff directory screen: server-driven list (search / filters / sort / pagination),
 * add/edit modal, delete confirmation and CSV export.
 */
export const useStaffDirectory = () => {
  const { can } = usePermission();
  const toast = useToast();
  const query = useListQuery({
    initialFilters: INITIAL_FILTERS,
    initialSort: { field: 'name', order: 'asc' },
  });
  const { params, page, setPage } = query;

  const listApi = useApi(staffService.list, { initialData: EMPTY });
  const statsState = useStaffStats();
  const createApi = useApi(staffService.create);
  const updateApi = useApi(staffService.update);
  const removeApi = useApi(staffService.remove);
  const [exporting, setExporting] = useState(false);

  const formModal = useModal();
  const deleteModal = useModal();

  const { execute: fetchList } = listApi;
  const load = useCallback(() => fetchList(params).catch(noop), [fetchList, params]);
  useEffect(() => {
    load();
  }, [load]);

  const { reload: reloadStats } = statsState;
  const refreshAll = useCallback(() => {
    load();
    reloadStats();
  }, [load, reloadStats]);

  const editing = formModal.data;
  const formInitialValues = useMemo(() => toStaffFormValues(editing), [editing]);

  const { execute: createStaff } = createApi;
  const { execute: updateStaff } = updateApi;
  const { close: closeForm } = formModal;
  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const payload = toStaffPayload(values);
        if (editing) await updateStaff(editing.id, payload);
        else await createStaff(payload);
        toast.success(editing ? MESSAGES.UPDATED(ENTITY) : MESSAGES.CREATED(ENTITY));
        closeForm();
        refreshAll();
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        toast.error(
          editing ? 'Unable to update staff member' : 'Unable to add staff member',
          appError.message,
        );
      }
    },
    [editing, updateStaff, createStaff, toast, closeForm, refreshAll],
  );

  const rows = listApi.data ?? EMPTY;
  const deleteTarget = deleteModal.data;
  const { execute: removeStaff } = removeApi;
  const { close: closeDelete } = deleteModal;
  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await removeStaff(deleteTarget.id);
      toast.success(MESSAGES.DELETED(ENTITY));
      closeDelete();
      if (rows.length <= 1 && page > 1) {
        setPage(page - 1);
        reloadStats();
      } else {
        refreshAll();
      }
    } catch (error) {
      toast.error('Unable to delete staff member', error.message);
      closeDelete();
    }
  }, [
    deleteTarget,
    removeStaff,
    toast,
    closeDelete,
    rows.length,
    page,
    setPage,
    reloadStats,
    refreshAll,
  ]);

  /** Export every row matching the current search/filters (not just the visible page). */
  const exportCsv = useCallback(async () => {
    setExporting(true);
    try {
      const response = await staffService.list({ ...params, page: 1, limit: STAFF_EXPORT_LIMIT });
      const records = response?.data ?? [];
      exportToCsv(buildExportFilename(), records, STAFF_CSV_COLUMNS);
      toast.success('Export ready', `${records.length} staff records exported to CSV.`);
    } catch (error) {
      toast.error('Unable to export staff', normalizeError(error).message);
    } finally {
      setExporting(false);
    }
  }, [params, toast]);

  return {
    staff: rows,
    meta: listApi.meta,
    // Until the first response arrives treat the table as loading (avoids an empty-state flash).
    loading: listApi.loading || (!listApi.meta && !listApi.error),
    error: listApi.error,
    reload: load,
    query,
    stats: statsState,
    canWrite: can(PERMISSIONS.STAFF_WRITE),
    form: {
      isOpen: formModal.isOpen,
      editing,
      initialValues: formInitialValues,
      openCreate: () => formModal.open(null),
      openEdit: formModal.open,
      close: closeForm,
      submit: handleSubmit,
    },
    deletion: {
      isOpen: deleteModal.isOpen,
      target: deleteTarget,
      deleting: removeApi.loading,
      open: deleteModal.open,
      close: closeDelete,
      confirm: confirmDelete,
    },
    exportCsv,
    exporting,
  };
};
