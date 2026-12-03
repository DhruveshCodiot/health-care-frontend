import { toPainArea } from '@/components/appointment/BodyPainSelector/bodyParts.config';
import { formatTime, toInputDate } from '@/utils/formatDate';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  DEFAULT_DURATION,
  STATUS_ACTIONS,
} from './appointmentConstants';

const MINUTE_MS = 60 * 1000;

const pad = (value) => String(value).padStart(2, '0');

/** Local `YYYY-MM-DD` key for grouping by calendar day. */
export const toDateKey = (value) => toInputDate(value);

/** Local `HH:mm` for `<input type="time">`. */
export const toTimeInput = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Local date + time inputs -> ISO string (UTC). */
export const combineDateTime = (date, time) => new Date(`${date}T${time}`).toISOString();

export const getEndTime = (appointment) =>
  new Date(new Date(appointment.date).getTime() + (Number(appointment.duration) || 0) * MINUTE_MS);

/** "09:30 AM – 10:00 AM" */
export const formatTimeRange = (appointment) =>
  appointment?.date
    ? `${formatTime(appointment.date)} – ${formatTime(getEndTime(appointment))}`
    : '—';

export const isActiveAppointment = (appointment) =>
  ACTIVE_APPOINTMENT_STATUSES.includes(appointment?.status);

/** Status actions available for the appointment's current status. */
export const getStatusActions = (status) =>
  STATUS_ACTIONS.filter((action) => action.from.includes(status));

// ---------- Form mapping ----------

/**
 * @param {object|null} appointment existing appointment (edit) or null (create)
 * @param {{ patientId?: string, date?: string, doctorId?: string }} [defaults] prefill for new bookings
 */
export const toAppointmentFormValues = (appointment, defaults = {}) => {
  if (!appointment) {
    return {
      patientId: defaults.patientId ?? '',
      departmentId: defaults.departmentId ?? '',
      doctorId: defaults.doctorId ?? '',
      date: defaults.date ?? toInputDate(new Date()),
      time: '',
      duration: DEFAULT_DURATION,
      type: 'Consultation',
      room: '',
      reason: '',
      notes: '',
      ...EMPTY_PAIN,
    };
  }
  return {
    patientId: appointment.patientId ?? '',
    departmentId: appointment.departmentId ?? '',
    doctorId: appointment.doctorId ?? '',
    date: toInputDate(appointment.date),
    time: toTimeInput(appointment.date),
    duration: appointment.duration ?? DEFAULT_DURATION,
    type: appointment.type ?? '',
    room: appointment.room ?? '',
    reason: appointment.reason ?? '',
    notes: appointment.notes ?? '',
    // restore the body map exactly as recorded
    bodyGender: appointment.bodyGender ?? '',
    painAreas: (appointment.painAreas ?? []).map(({ code, view }) => ({ code, view })),
    painDescription: appointment.painDescription ?? '',
    painSeverity: appointment.painSeverity ?? '',
    painDuration: appointment.painDuration ?? '',
    painType: appointment.painType ?? '',
  };
};

/** Pain-map form defaults (body figure follows the patient once one is chosen). */
const EMPTY_PAIN = {
  bodyGender: '',
  painAreas: [],
  painDescription: '',
  painSeverity: '',
  painDuration: '',
  painType: '',
};

export const toAppointmentPayload = ({
  date,
  time,
  duration,
  room,
  reason,
  notes,
  bodyGender,
  painAreas = [],
  painDescription = '',
  ...rest
}) => ({
  ...rest,
  date: combineDateTime(date, time),
  duration: Number(duration),
  room: room.trim(),
  reason: reason.trim(),
  notes: notes.trim(),
  // `{ code, name, view, side }` per area - the shape stored in appointment_pain_areas
  painAreas: painAreas.map(toPainArea),
  bodyGender: painAreas.length ? bodyGender || 'male' : null,
  painDescription: painDescription.trim(),
});

// ---------- Calendar ----------

export const startOfMonth = (value) => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), 1);
};

export const addMonths = (value, amount) => {
  const date = startOfMonth(value);
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
};

/** Six-week (or five-week) grid of days covering the month, weeks starting on Sunday. */
export const buildMonthGrid = (month, today = new Date()) => {
  const first = startOfMonth(month);
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((first.getDay() + daysInMonth) / 7);
  const todayKey = toDateKey(today);

  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (__, day) => {
      const date = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + week * 7 + day,
      );
      const key = toDateKey(date);
      return {
        key,
        date,
        day: date.getDate(),
        inMonth: date.getMonth() === first.getMonth(),
        isToday: key === todayKey,
        isWeekend: day === 0 || day === 6,
      };
    }),
  );
};

/**
 * Date range to request for a month grid. Padded by a day on both sides because the API
 * filters by UTC date while the grid groups by local date.
 */
export const getMonthRange = (month) => {
  const grid = buildMonthGrid(month);
  const first = grid[0][0].date;
  const last = grid[grid.length - 1][6].date;
  const from = new Date(first.getFullYear(), first.getMonth(), first.getDate() - 1);
  const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  return { from: toDateKey(from), to: toDateKey(to) };
};

/** `{ 'YYYY-MM-DD': Appointment[] }` sorted by start time. */
export const groupByDay = (appointments = []) =>
  [...appointments]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .reduce((groups, appointment) => {
      const key = toDateKey(appointment.date);
      (groups[key] ??= []).push(appointment);
      return groups;
    }, {});
