import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { MESSAGES } from '@/constants/messages';
import { ROUTES, buildPath } from '@/constants/routes';
import { useApi } from '@/hooks/useApi';
import { useCrud } from '@/hooks/useCrud';
import { useDebounce } from '@/hooks/useDebounce';
import { useListQuery } from '@/hooks/useListQuery';
import { useToast } from '@/hooks/useToast';
import { doctorService } from '@/features/doctors/doctorService';
import { departmentService } from '@/features/departments/departmentService';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { exportToCsv, noop, sortBy } from '@/utils/helpers';
import { patientCrud } from './patientSlice';
import { patientService } from './patientService';
import { PATIENT_CSV_COLUMNS, patientCsvFilename, toPatientPayload } from './patientUtils';

/** Largest page the API serves - used to export every row matching the current filters. */
const EXPORT_LIMIT = 200;

export const PATIENT_LIST_FILTERS = Object.freeze({ status: '', gender: '', departmentId: '' });

/** Patients Redux state + actions with domain names. */
export const usePatients = () => {
  const crud = useCrud(patientCrud);
  return {
    patients: crud.items,
    meta: crud.meta,
    loading: crud.listLoading,
    loaded: crud.listLoaded,
    error: crud.listError,
    selectedPatient: crud.selected,
    patientLoading: crud.selectedLoading,
    patientError: crud.selectedError,
    mutating: crud.mutating,
    fetchPatients: crud.fetchList,
    fetchPatient: crud.fetchById,
    createPatient: crud.create,
    updatePatient: crud.update,
    deletePatient: crud.remove,
    clearSelectedPatient: crud.clearSelected,
    refresh: crud.refresh,
  };
};

const toArray = (value) => (Array.isArray(value) ? value : []);

/** Doctor + department lookups for selects (patient form, appointment form, filters). */
export const useCareTeamOptions = () => {
  const doctorsQuery = useApi(doctorService.getOptions, { immediate: true });
  const departmentsQuery = useApi(departmentService.getOptions, { immediate: true });
  const { execute: loadDoctors } = doctorsQuery;
  const { execute: loadDepartments } = departmentsQuery;

  const doctors = useMemo(() => sortBy(toArray(doctorsQuery.data), 'name'), [doctorsQuery.data]);
  const departments = useMemo(
    () => sortBy(toArray(departmentsQuery.data), 'name'),
    [departmentsQuery.data],
  );

  const departmentOptions = useMemo(
    () => departments.map((department) => ({ value: department.id, label: department.name })),
    [departments],
  );

  const getDoctorOptions = useCallback(
    (departmentId) =>
      doctors
        .filter((doctor) => !departmentId || doctor.departmentId === departmentId)
        .map((doctor) => ({ value: doctor.id, label: doctor.name })),
    [doctors],
  );

  const doctorOptions = useMemo(() => getDoctorOptions(), [getDoctorOptions]);
  const findDoctor = useCallback(
    (id) => doctors.find((doctor) => doctor.id === id) ?? null,
    [doctors],
  );

  const retry = useCallback(() => {
    loadDoctors().catch(noop);
    loadDepartments().catch(noop);
  }, [loadDoctors, loadDepartments]);

  return {
    doctors,
    departments,
    doctorOptions,
    departmentOptions,
    getDoctorOptions,
    findDoctor,
    loading: doctorsQuery.loading || departmentsQuery.loading,
    error: doctorsQuery.error ?? departmentsQuery.error,
    retry,
  };
};

/** Controller for the patients list screen: query state, fetching, selection, export and delete. */
export const usePatientList = () => {
  const toast = useToast();
  const { patients, meta, loading, loaded, error, fetchPatients, deletePatient } = usePatients();
  const query = useListQuery({
    initialFilters: PATIENT_LIST_FILTERS,
    initialSort: { field: 'id', order: 'desc' },
  });
  const { params, page, setPage } = query;
  const [selectedIds, setSelectedIds] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchPatients(params);
  }, [fetchPatients, params]);

  const reload = useCallback(() => fetchPatients(params), [fetchPatients, params]);

  /** Delete one or many patients. Resolves `true` when every delete succeeded. */
  const removePatients = useCallback(
    async (ids) => {
      setDeleting(true);
      const results = await Promise.allSettled(ids.map((id) => deletePatient(id)));
      setDeleting(false);
      const deletedIds = ids.filter((_, index) => results[index].status === 'fulfilled');
      const failure = results.find((result) => result.status === 'rejected');

      if (deletedIds.length > 0) {
        toast.success(
          deletedIds.length === 1
            ? MESSAGES.DELETED('Patient')
            : `${deletedIds.length} patients deleted successfully`,
        );
        setSelectedIds((current) => current.filter((id) => !deletedIds.includes(id)));
        // Refill the page from the server (or step back if the page is now empty).
        if (deletedIds.length >= patients.length && page > 1) setPage(page - 1);
        else fetchPatients(params);
      }
      if (failure) {
        toast.error('Unable to delete patient', normalizeError(failure.reason).message);
      }
      return !failure;
    },
    [deletePatient, toast, patients.length, page, setPage, fetchPatients, params],
  );

  const exportRows = useCallback(
    (rows) => {
      exportToCsv(patientCsvFilename(), rows, PATIENT_CSV_COLUMNS);
      toast.success(
        'Export ready',
        `${rows.length} patient${rows.length === 1 ? '' : 's'} exported to CSV.`,
      );
    },
    [toast],
  );

  /** Export every patient matching the current search and filters (not just the visible page). */
  const exportAll = useCallback(async () => {
    setExporting(true);
    try {
      const response = await patientService.list({ ...params, page: 1, limit: EXPORT_LIMIT });
      const rows = toArray(response?.data);
      if (rows.length === 0)
        toast.info('Nothing to export', 'No patients match the current filters.');
      else exportRows(rows);
    } catch (exportError) {
      toast.error('Export failed', normalizeError(exportError).message);
    } finally {
      setExporting(false);
    }
  }, [params, exportRows, toast]);

  return {
    patients,
    meta,
    loading: loading || (!loaded && !error),
    error,
    reload,
    query,
    selectedIds,
    setSelectedIds,
    removePatients,
    deleting,
    exportRows,
    exportAll,
    exporting,
  };
};

/** Load a single patient for the details / edit screens. */
export const usePatientDetails = (id) => {
  const { selectedPatient, patientLoading, patientError, fetchPatient } = usePatients();

  useEffect(() => {
    if (id) fetchPatient(id);
  }, [fetchPatient, id]);

  const patient = selectedPatient?.id === id ? selectedPatient : null;
  const reload = useCallback(() => fetchPatient(id), [fetchPatient, id]);

  return {
    patient,
    loading: patientLoading && !patient,
    refreshing: patientLoading && Boolean(patient),
    error: patient ? null : patientError,
    notFound: patientError?.status === 404,
    reload,
  };
};

/** Delete the current patient from the details screen, then return to the list. */
export const useDeletePatient = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { deletePatient, mutating } = usePatients();

  const remove = useCallback(
    async (id) => {
      try {
        await deletePatient(id);
        toast.success(MESSAGES.DELETED('Patient'));
        navigate(ROUTES.PATIENTS, { replace: true });
        return true;
      } catch (error) {
        toast.error('Unable to delete patient', normalizeError(error).message);
        return false;
      }
    },
    [deletePatient, toast, navigate],
  );

  return { remove, deleting: mutating };
};

/** Formik submit handler for the add / edit patient form. */
export const usePatientFormSubmit = (patientId) => {
  const toast = useToast();
  const navigate = useNavigate();
  const { createPatient, updatePatient } = usePatients();
  const isEdit = Boolean(patientId);

  return useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const payload = toPatientPayload(values);
        const response = isEdit
          ? await updatePatient(patientId, payload)
          : await createPatient(payload);
        toast.success(isEdit ? MESSAGES.UPDATED('Patient') : MESSAGES.CREATED('Patient'));
        navigate(buildPath(ROUTES.PATIENT_DETAILS, { id: response?.data?.id ?? patientId }));
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        toast.error(
          isEdit ? 'Unable to update patient' : 'Unable to create patient',
          appError.message,
        );
      }
    },
    [isEdit, patientId, createPatient, updatePatient, toast, navigate],
  );
};

/** Sub-resource loader for a details tab (history, appointments, billing, documents). */
const usePatientResource = (loader, id) => {
  const { data, meta, loading, error, execute } = useApi(loader, {
    immediate: Boolean(id),
    params: id,
  });
  const reload = useCallback(() => execute(id).catch(noop), [execute, id]);
  return { data, meta, loading, error, reload };
};

export const usePatientHistory = (id) => usePatientResource(patientService.getMedicalHistory, id);
export const usePatientAppointments = (id) =>
  usePatientResource(patientService.getAppointments, id);
export const usePatientBilling = (id) => usePatientResource(patientService.getBilling, id);
export const usePatientDocuments = (id) => usePatientResource(patientService.getDocuments, id);

/**
 * Debounced server-side patient search for pickers (e.g. the appointment form).
 * @param {string} term
 */
export const usePatientSearch = (term, { limit = 8 } = {}) => {
  const debounced = useDebounce(term.trim(), 250);
  const params = useMemo(
    () => ({ search: debounced, limit, sortBy: 'name', sortOrder: 'asc' }),
    [debounced, limit],
  );
  const { data, loading, error } = useApi(patientService.list, { immediate: true, params });
  return { results: toArray(data), loading: loading || debounced !== term.trim(), error };
};

/** Fetch one patient by id without touching Redux (e.g. to label a pre-selected value). */
export const usePatientLookup = (id) => {
  const { data, loading } = useApi(patientService.getById, { immediate: Boolean(id), params: id });
  return { patient: id && data?.id === id ? data : null, loading };
};
