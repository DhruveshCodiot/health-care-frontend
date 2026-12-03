import { useCallback, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { REQUEST_STATUS } from '@/app/createCrudSlice';
import { MESSAGES } from '@/constants/messages';
import { APPOINTMENT_STATUS } from '@/constants/status';
import { updateAppointmentStatus } from '@/features/appointments/appointmentSlice';
import { useToast } from '@/hooks/useToast';
import { fetchAdmissionsTrend, fetchDashboard, selectDashboard } from './dashboardSlice';

/** Cancel an appointment from a dashboard widget. Resolves `true` on success. */
export const useCancelAppointment = () => {
  const dispatch = useDispatch();
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);

  const cancelAppointment = useCallback(
    async (appointment) => {
      if (!appointment) return false;
      setCancelling(true);
      try {
        await dispatch(
          updateAppointmentStatus({ id: appointment.id, status: APPOINTMENT_STATUS.CANCELLED }),
        ).unwrap();
        toast.success(
          MESSAGES.UPDATED('Appointment'),
          `${appointment.patientName}'s appointment was cancelled.`,
        );
        return true;
      } catch (error) {
        toast.error('Unable to cancel appointment', error.message);
        return false;
      } finally {
        setCancelling(false);
      }
    },
    [dispatch, toast],
  );

  return { cancelAppointment, cancelling };
};

export const useDashboard = () => {
  const dispatch = useDispatch();
  const state = useSelector(selectDashboard);

  const loadDashboard = useCallback(() => dispatch(fetchDashboard()), [dispatch]);
  const changeAdmissionsRange = useCallback(
    (range) => dispatch(fetchAdmissionsTrend(range)),
    [dispatch],
  );

  const isFirstLoad = state.status === REQUEST_STATUS.LOADING && !state.overview;

  return {
    overview: state.overview,
    loading: isFirstLoad,
    refreshing: state.status === REQUEST_STATUS.LOADING && Boolean(state.overview),
    error: state.error,
    lastUpdated: state.lastUpdated,
    admissionsTrend: state.admissionsTrend,
    admissionsRange: state.admissionsRange,
    admissionsLoading: state.admissionsStatus === REQUEST_STATUS.LOADING,
    admissionsError: state.admissionsError,
    loadDashboard,
    changeAdmissionsRange,
  };
};
