import { DOCTOR_STATUS } from '@/constants/status';
import { formatTime } from '@/utils/formatDate';
import {
  DEFAULT_WORKING_DAYS,
  DEFAULT_WORKING_HOURS,
  SCHEDULE_WINDOW,
  WEEK_DAYS,
} from './doctorConstants';

/** '09:30' -> 570 */
export const timeToMinutes = (value) => {
  if (!value) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

/** '14:00' -> '02:00 PM' (locale aware). */
export const formatClock = (value) => {
  const minutes = timeToMinutes(value);
  if (minutes === null) return '—';
  return formatTime(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
};

/** Duration between two clock times, e.g. '8h' or '7.5h'. */
export const formatShiftLength = (start, end) => {
  const length = (timeToMinutes(end) - timeToMinutes(start)) / 60;
  if (!Number.isFinite(length) || length <= 0) return '—';
  return `${Number.isInteger(length) ? length : length.toFixed(1)}h`;
};

export const getWeeklyHours = (schedule = []) =>
  schedule.reduce(
    (total, slot) => total + Math.max(0, timeToMinutes(slot.end) - timeToMinutes(slot.start)) / 60,
    0,
  );

export const formatRating = (rating) =>
  rating === null || rating === undefined ? null : Number(rating).toFixed(1);

export const formatExperience = (years) => {
  if (years === null || years === undefined) return '—';
  return `${years} ${Number(years) === 1 ? 'year' : 'years'}`;
};

/**
 * Rows for the weekly availability grid. Bar position is a percentage of SCHEDULE_WINDOW,
 * clamped so early/late shifts still render inside the track.
 */
export const buildWeeklyAvailability = (schedule = [], week = [], status) => {
  const windowStart = SCHEDULE_WINDOW.startHour * 60;
  const windowLength = (SCHEDULE_WINDOW.endHour - SCHEDULE_WINDOW.startHour) * 60;
  const todayName = WEEK_DAYS[(new Date().getDay() + 6) % 7];
  const onLeave = status === DOCTOR_STATUS.ON_LEAVE;

  return WEEK_DAYS.map((day) => {
    const slot = schedule.find((entry) => entry.day === day);
    const upcoming = week.find((entry) => entry.day === day);
    if (!slot) {
      return {
        day,
        short: day.slice(0, 3),
        available: false,
        isToday: day === todayName,
        appointments: upcoming?.appointments ?? 0,
      };
    }
    const start = Math.max(timeToMinutes(slot.start), windowStart);
    const end = Math.min(timeToMinutes(slot.end), windowStart + windowLength);
    return {
      day,
      short: day.slice(0, 3),
      available: true,
      onLeave,
      isToday: day === todayName,
      start: slot.start,
      end: slot.end,
      label: `${formatClock(slot.start)} – ${formatClock(slot.end)}`,
      length: formatShiftLength(slot.start, slot.end),
      offset: ((start - windowStart) / windowLength) * 100,
      width: (Math.max(end - start, 0) / windowLength) * 100,
      appointments: upcoming?.appointments ?? 0,
    };
  });
};

/** Hour ticks for the timeline header, e.g. [6, 8, 10, ...]. */
export const getTimelineTicks = (step = 2) => {
  const ticks = [];
  for (let hour = SCHEDULE_WINDOW.startHour; hour <= SCHEDULE_WINDOW.endHour; hour += step) {
    ticks.push({
      hour,
      label: formatClock(`${String(hour).padStart(2, '0')}:00`).replace(':00', ''),
      offset:
        ((hour - SCHEDULE_WINDOW.startHour) /
          (SCHEDULE_WINDOW.endHour - SCHEDULE_WINDOW.startHour)) *
        100,
    });
  }
  return ticks;
};

/** API doctor -> Formik values (every field defined so inputs stay controlled). */
export const toDoctorFormValues = (doctor) => {
  const schedule = WEEK_DAYS.map((day) => {
    const slot = doctor?.schedule?.find((entry) => entry.day === day);
    if (doctor) {
      return {
        day,
        enabled: Boolean(slot),
        start: slot?.start ?? DEFAULT_WORKING_HOURS.start,
        end: slot?.end ?? DEFAULT_WORKING_HOURS.end,
      };
    }
    return { day, enabled: DEFAULT_WORKING_DAYS.includes(day), ...DEFAULT_WORKING_HOURS };
  });

  return {
    firstName: doctor?.firstName ?? '',
    lastName: doctor?.lastName ?? '',
    email: doctor?.email ?? '',
    phone: doctor?.phone ?? '',
    gender: doctor?.gender ?? '',
    specialization: doctor?.specialization ?? '',
    departmentId: doctor?.departmentId ?? '',
    qualification: doctor?.qualification ?? '',
    experience: doctor?.experience ?? '',
    consultationFee: doctor?.consultationFee ?? '',
    status: doctor?.status ?? DOCTOR_STATUS.AVAILABLE,
    room: doctor?.room ?? '',
    schedule,
    bio: doctor?.bio ?? '',
  };
};

/** Formik values -> API payload. */
export const toDoctorPayload = (values) => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  email: values.email.trim(),
  phone: values.phone.trim(),
  gender: values.gender,
  specialization: values.specialization,
  departmentId: values.departmentId,
  qualification: values.qualification.trim(),
  experience: Number(values.experience),
  consultationFee: Number(values.consultationFee),
  status: values.status,
  room: values.room.trim(),
  schedule: values.schedule
    .filter((slot) => slot.enabled)
    .map(({ day, start, end }) => ({ day, start, end })),
  bio: values.bio.trim(),
});

/** Parse a `field:order` sort option value. */
export const parseSortValue = (value) => {
  if (!value) return { field: null, order: 'asc' };
  const [field, order = 'asc'] = value.split(':');
  return { field, order };
};

export const toSortValue = (sort) => (sort?.field ? `${sort.field}:${sort.order}` : '');
