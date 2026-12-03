import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { useApi } from '@/hooks/useApi';
import { useCrud } from '@/hooks/useCrud';
import { useListQuery } from '@/hooks/useListQuery';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useToast } from '@/hooks/useToast';
import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { applyApiErrorsToForm } from '@/utils/error';
import { toInputDate } from '@/utils/formatDate';
import { noop } from '@/utils/helpers';
import { doctorCrud } from './doctorSlice';
import { doctorService } from './doctorService';
import {
  DOCTORS_PAGE_SIZE,
  DOCTOR_TABS,
  DOCTOR_VIEW,
  DOCTOR_VIEW_STORAGE_KEY,
  UPCOMING_APPOINTMENTS_LIMIT,
} from './doctorConstants';
import {
  buildWeeklyAvailability,
  getWeeklyHours,
  toDoctorFormValues,
  toDoctorPayload,
} from './doctorHelpers';

const EMPTY = Object.freeze([]);
const ENTITY = 'Doctor';

/** Redux-backed doctor state, renamed for the domain. */
export const useDoctors = () => {
  const crud = useCrud(doctorCrud);
  return {
    doctors: crud.items,
    meta: crud.meta,
    doctor: crud.selected,
    loading: crud.listLoading,
    loaded: crud.listLoaded,
    error: crud.listError,
    doctorLoading: crud.selectedLoading,
    doctorError: crud.selectedError,
    saving: crud.mutating,
    fetchDoctors: crud.fetchList,
    fetchDoctor: crud.fetchById,
    createDoctor: crud.create,
    updateDoctor: crud.update,
    deleteDoctor: crud.remove,
    refresh: crud.refresh,
  };
};

/** Write permissions for doctor screens (UX only - the API enforces access). */
export const useDoctorPermissions = () => {
  const { can } = usePermission();
  return { canWrite: can(PERMISSIONS.DOCTORS_WRITE), canDelete: can(PERMISSIONS.DOCTORS_DELETE) };
};

/**
 * Delete flow shared by the list and details pages: confirm dialog state + API call + toasts.
 * @param {{ onDeleted?: (doctor) => void }} options
 */
export const useDoctorDelete = ({ onDeleted } = {}) => {
  const { deleteDoctor, saving } = useDoctors();
  const toast = useToast();
  const dialog = useModal();
  const { close } = dialog;
  const target = dialog.data;

  const confirm = useCallback(async () => {
    if (!target) return;
    try {
      await deleteDoctor(target.id);
      toast.success(MESSAGES.DELETED(ENTITY));
      close();
      onDeleted?.(target);
    } catch (error) {
      toast.error('Unable to delete doctor', error.message);
      close();
    }
  }, [target, deleteDoctor, toast, close, onDeleted]);

  return { dialog, target, deleting: saving, confirm };
};

/** Doctors list screen: query state, fetching, view mode and delete flow. */
export const useDoctorsDirectory = () => {
  const { doctors, meta, loading, error, fetchDoctors } = useDoctors();
  const query = useListQuery({
    initialFilters: { departmentId: '', specialization: '', status: '' },
    initialLimit: DOCTORS_PAGE_SIZE,
  });
  const [view, setView] = useLocalStorage(DOCTOR_VIEW_STORAGE_KEY, DOCTOR_VIEW.GRID);
  const { params, page, setPage } = query;

  const load = useCallback(() => fetchDoctors(params), [fetchDoctors, params]);
  useEffect(() => {
    load();
  }, [load]);

  const handleDeleted = useCallback(() => {
    // Step back when the last card on a page was removed; otherwise refill the page.
    if (doctors.length <= 1 && page > 1) setPage(page - 1);
    else load();
  }, [doctors.length, page, setPage, load]);

  const deletion = useDoctorDelete({ onDeleted: handleDeleted });

  return {
    doctors,
    meta,
    query,
    view: Object.values(DOCTOR_VIEW).includes(view) ? view : DOCTOR_VIEW.GRID,
    setView,
    initialLoading: loading && doctors.length === 0,
    refreshing: loading && doctors.length > 0,
    loading,
    error,
    reload: load,
    deletion,
  };
};

/** Doctor profile (from Redux `selected`). */
export const useDoctorDetails = (id) => {
  const { doctor, doctorLoading, doctorError, fetchDoctor } = useDoctors();
  const navigate = useNavigate();

  const load = useCallback(() => fetchDoctor(id), [fetchDoctor, id]);
  useEffect(() => {
    load();
  }, [load]);

  const current = doctor?.id === id ? doctor : null;
  const deletion = useDoctorDelete({
    onDeleted: () => navigate(ROUTES.DOCTORS, { replace: true }),
  });

  return {
    doctor: current,
    loading: doctorLoading && !current,
    error: current ? null : doctorError,
    reload: load,
    deletion,
  };
};

/** Weekly availability + next-7-days load for the Schedule tab. */
export const useDoctorSchedule = (id, status) => {
  const { data, loading, error, execute } = useApi(doctorService.getSchedule, {
    immediate: true,
    params: id,
  });
  const current = data?.doctorId === id ? data : null;

  const rows = useMemo(
    () =>
      current
        ? buildWeeklyAvailability(current.schedule, current.week, status ?? current.status)
        : EMPTY,
    [current, status],
  );
  const weeklyHours = useMemo(() => getWeeklyHours(current?.schedule ?? EMPTY), [current]);

  return {
    rows,
    week: current?.week ?? EMPTY,
    weeklyHours,
    workingDays: current?.schedule?.length ?? 0,
    loading: loading && !current,
    error,
    reload: useCallback(() => execute(id).catch(noop), [execute, id]),
  };
};

/** Server-paginated sub-resource list (appointments / patients) driven by `useListQuery`. */
const usePagedDoctorResource = (fetcher, id, listOptions) => {
  const query = useListQuery(listOptions);
  const { data, meta, loading, error, execute } = useApi(fetcher, { initialData: EMPTY });
  const { params } = query;

  const load = useCallback(() => execute(id, params).catch(noop), [execute, id, params]);
  useEffect(() => {
    load();
  }, [load]);

  return {
    items: data ?? EMPTY,
    meta,
    loading: loading || (!meta && !error),
    error,
    reload: load,
    query,
  };
};

export const useDoctorAppointments = (id) => {
  const { items, ...rest } = usePagedDoctorResource(doctorService.getAppointments, id, {
    initialFilters: { status: '' },
    initialSort: { field: 'date', order: 'desc' },
  });
  return { appointments: items, ...rest };
};

export const useDoctorPatients = (id) => {
  const { items, ...rest } = usePagedDoctorResource(doctorService.getPatients, id, {
    initialFilters: { status: '' },
    initialSort: { field: 'name', order: 'asc' },
  });
  return { patients: items, ...rest };
};

/** Next few active appointments for the Overview tab. */
export const useUpcomingDoctorAppointments = (id) => {
  const params = useMemo(
    () => ({
      from: toInputDate(new Date()),
      sortBy: 'date',
      sortOrder: 'asc',
      limit: 50,
    }),
    [],
  );
  const { data, loading, error, execute } = useApi(doctorService.getAppointments, {
    initialData: EMPTY,
  });

  const load = useCallback(() => execute(id, params).catch(noop), [execute, id, params]);
  useEffect(() => {
    load();
  }, [load]);

  const appointments = useMemo(() => {
    const now = Date.now();
    return (data ?? EMPTY)
      .filter(
        (appointment) =>
          new Date(appointment.date).getTime() >= now &&
          [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED].includes(appointment.status),
      )
      .slice(0, UPCOMING_APPOINTMENTS_LIMIT);
  }, [data]);

  return { appointments, loading, error, reload: load };
};

/** Active details tab kept in `?tab=` so tabs are linkable and survive refresh. */
export const useDoctorTab = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const active = Object.values(DOCTOR_TABS).includes(requested) ? requested : DOCTOR_TABS.OVERVIEW;
  const setActive = useCallback(
    (tab) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (tab === DOCTOR_TABS.OVERVIEW) next.delete('tab');
          else next.set('tab', tab);
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  return [active, setActive];
};

/** Add / edit doctor form: initial values, submit, toasts and navigation. */
export const useDoctorForm = (id) => {
  const isEdit = Boolean(id);
  const { doctor, doctorLoading, doctorError, fetchDoctor, createDoctor, updateDoctor } =
    useDoctors();
  const navigate = useNavigate();
  const toast = useToast();

  const load = useCallback(() => {
    if (isEdit) fetchDoctor(id);
  }, [isEdit, fetchDoctor, id]);
  useEffect(() => {
    load();
  }, [load]);

  const current = isEdit && doctor?.id === id ? doctor : null;
  const initialValues = useMemo(() => toDoctorFormValues(current), [current]);

  const handleSubmit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const payload = toDoctorPayload(values);
        const response = isEdit ? await updateDoctor(id, payload) : await createDoctor(payload);
        toast.success(isEdit ? MESSAGES.UPDATED(ENTITY) : MESSAGES.CREATED(ENTITY));
        navigate(buildPath(ROUTES.DOCTOR_DETAILS, { id: response?.data?.id ?? id }));
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        toast.error(
          isEdit ? 'Unable to update doctor' : 'Unable to create doctor',
          appError.message,
        );
      }
    },
    [isEdit, id, updateDoctor, createDoctor, toast, navigate],
  );

  const cancel = useCallback(
    () => navigate(isEdit ? buildPath(ROUTES.DOCTOR_DETAILS, { id }) : ROUTES.DOCTORS),
    [navigate, isEdit, id],
  );

  return {
    isEdit,
    doctor: current,
    initialValues,
    loading: isEdit && !current && (doctorLoading || !doctorError),
    error: isEdit && !current ? doctorError : null,
    reload: load,
    handleSubmit,
    cancel,
  };
};
