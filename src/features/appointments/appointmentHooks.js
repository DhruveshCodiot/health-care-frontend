import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { MESSAGES } from '@/constants/messages';
import { ROUTES, buildPath } from '@/constants/routes';
import { STATUS_META } from '@/constants/status';
import { useApi } from '@/hooks/useApi';
import { useCrud } from '@/hooks/useCrud';
import { useListQuery } from '@/hooks/useListQuery';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { noop } from '@/utils/helpers';
import { appointmentCrud, updateAppointmentStatus } from './appointmentSlice';
import { appointmentService } from './appointmentService';
import {
  addMonths,
  getMonthRange,
  groupByDay,
  startOfMonth,
  toAppointmentPayload,
  toDateKey,
} from './appointmentUtils';

export const APPOINTMENT_LIST_FILTERS = Object.freeze({
  date: '',
  doctorId: '',
  departmentId: '',
  status: '',
});

/** Appointments Redux state + actions with domain names. */
export const useAppointments = () => {
  const dispatch = useDispatch();
  const crud = useCrud(appointmentCrud);

  const updateStatus = useCallback(
    (id, status) => dispatch(updateAppointmentStatus({ id, status })).unwrap(),
    [dispatch],
  );

  return {
    appointments: crud.items,
    meta: crud.meta,
    loading: crud.listLoading,
    loaded: crud.listLoaded,
    error: crud.listError,
    selectedAppointment: crud.selected,
    appointmentLoading: crud.selectedLoading,
    appointmentError: crud.selectedError,
    mutating: crud.mutating,
    fetchAppointments: crud.fetchList,
    fetchAppointment: crud.fetchById,
    createAppointment: crud.create,
    updateAppointment: crud.update,
    deleteAppointment: crud.remove,
    updateStatus,
  };
};

/**
 * Filter state shared by the list and calendar views. The single `date` filter is sent
 * to the API as a `from`/`to` range.
 */
export const useAppointmentQuery = () => {
  const query = useListQuery({
    initialFilters: APPOINTMENT_LIST_FILTERS,
    initialSort: { field: 'date', order: 'desc' },
  });

  const listParams = useMemo(() => {
    const { date, ...rest } = query.params;
    return date ? { ...rest, from: date, to: date } : rest;
  }, [query.params]);

  /** Filters that apply to the calendar (it has its own month range). */
  const calendarFilters = useMemo(() => {
    const { doctorId, departmentId, status, search } = query.params;
    return { doctorId, departmentId, status, search };
  }, [query.params]);

  return { ...query, listParams, calendarFilters };
};

/** Fetches the paginated list whenever the query changes. */
export const useAppointmentList = (listParams) => {
  const { appointments, meta, loading, loaded, error, fetchAppointments } = useAppointments();

  useEffect(() => {
    fetchAppointments(listParams);
  }, [fetchAppointments, listParams]);

  const reload = useCallback(() => fetchAppointments(listParams), [fetchAppointments, listParams]);

  return { appointments, meta, loading: loading || (!loaded && !error), error, reload };
};

/** Status transitions with user feedback. Tracks which appointment/status is in flight. */
export const useAppointmentStatus = () => {
  const toast = useToast();
  const { updateStatus } = useAppointments();
  const [pending, setPending] = useState(null);

  const changeStatus = useCallback(
    async (appointment, status) => {
      setPending({ id: appointment.id, status });
      try {
        const response = await updateStatus(appointment.id, status);
        toast.success(
          MESSAGES.UPDATED('Appointment'),
          `Marked as ${STATUS_META[status]?.label.toLowerCase()}.`,
        );
        return response?.data ?? null;
      } catch (error) {
        toast.error('Unable to update appointment', normalizeError(error).message);
        return null;
      } finally {
        setPending(null);
      }
    },
    [updateStatus, toast],
  );

  return { changeStatus, pending };
};

/** Month calendar data (local request state - not shared with the list). */
export const useAppointmentCalendar = (filters, initialMonth) => {
  const [month, setMonth] = useState(() => startOfMonth(initialMonth ?? new Date()));
  const params = useMemo(() => ({ ...getMonthRange(month), ...filters }), [month, filters]);
  const { data, loading, error, execute } = useApi(appointmentService.getCalendar, {
    immediate: true,
    params,
  });
  const appointmentsByDay = useMemo(() => groupByDay(Array.isArray(data) ? data : []), [data]);

  const goToMonth = useCallback((value) => setMonth(startOfMonth(value)), []);
  const nextMonth = useCallback(() => setMonth((current) => addMonths(current, 1)), []);
  const previousMonth = useCallback(() => setMonth((current) => addMonths(current, -1)), []);
  const reload = useCallback(() => execute(params).catch(noop), [execute, params]);

  return {
    month,
    appointmentsByDay,
    total: Array.isArray(data) ? data.length : 0,
    loading,
    error,
    reload,
    goToMonth,
    nextMonth,
    previousMonth,
  };
};

/** Load a single appointment for the details / edit screens. */
export const useAppointmentDetails = (id) => {
  const { selectedAppointment, appointmentLoading, appointmentError, fetchAppointment } =
    useAppointments();

  useEffect(() => {
    if (id) fetchAppointment(id);
  }, [fetchAppointment, id]);

  const appointment = id && selectedAppointment?.id === id ? selectedAppointment : null;
  const reload = useCallback(() => fetchAppointment(id), [fetchAppointment, id]);

  return {
    appointment,
    loading: Boolean(id) && appointmentLoading && !appointment,
    error: appointment ? null : appointmentError,
    notFound: appointmentError?.status === 404,
    reload,
  };
};

/**
 * Other bookings for a doctor on a given day, so the scheduler can avoid clashes.
 * @param {string} doctorId
 * @param {string} date `YYYY-MM-DD`
 * @param {string} [excludeId] the appointment being edited
 */
export const useDoctorDaySchedule = (doctorId, date, excludeId) => {
  const params = useMemo(() => {
    if (!doctorId || !date) return undefined;
    const day = new Date(`${date}T00:00`);
    if (Number.isNaN(day.getTime())) return undefined;
    const shift = (days) =>
      toDateKey(new Date(day.getFullYear(), day.getMonth(), day.getDate() + days));
    return { doctorId, from: shift(-1), to: shift(1) };
  }, [doctorId, date]);

  const { data, loading, error } = useApi(appointmentService.getCalendar, {
    immediate: Boolean(params),
    params,
  });

  const bookings = useMemo(
    () =>
      (params && Array.isArray(data) ? data : []).filter(
        (item) =>
          item.id !== excludeId && toDateKey(item.date) === date && item.doctorId === doctorId,
      ),
    [data, params, excludeId, date, doctorId],
  );

  return { bookings, loading: Boolean(params) && loading, error, enabled: Boolean(params) };
};

/** Formik submit handler for the create / edit appointment form. */
export const useAppointmentFormSubmit = (appointmentId) => {
  const toast = useToast();
  const navigate = useNavigate();
  const { createAppointment, updateAppointment } = useAppointments();
  const isEdit = Boolean(appointmentId);

  return useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const payload = toAppointmentPayload(values);
        const response = isEdit
          ? await updateAppointment(appointmentId, payload)
          : await createAppointment(payload);
        toast.success(isEdit ? MESSAGES.UPDATED('Appointment') : MESSAGES.CREATED('Appointment'));
        navigate(
          buildPath(ROUTES.APPOINTMENT_DETAILS, { id: response?.data?.id ?? appointmentId }),
        );
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        toast.error(
          isEdit ? 'Unable to update appointment' : 'Unable to book appointment',
          appError.message,
        );
      }
    },
    [isEdit, appointmentId, createAppointment, updateAppointment, toast, navigate],
  );
};
