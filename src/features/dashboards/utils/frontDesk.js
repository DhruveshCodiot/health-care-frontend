import { CalendarDays, Footprints, Hourglass, Timer, UserCheck } from 'lucide-react';
import { formatTime } from '@/utils/formatDate';

const MINUTE_MS = 60 * 1000;

/** Waits longer than this are highlighted (colour + icon + text). */
export const LONG_WAIT_MINUTES = 20;

export const QUEUE_STATUS = Object.freeze({
  EXPECTED: 'expected',
  ARRIVED: 'arrived',
  WAITING: 'waiting',
  WITH_DOCTOR: 'with_doctor',
  COMPLETED: 'completed',
  NO_SHOW: 'no_show',
});

export const QUEUE_STATUS_META = Object.freeze({
  expected: { label: 'Expected', variant: 'neutral' },
  arrived: { label: 'Arrived', variant: 'info' },
  waiting: { label: 'Waiting', variant: 'warning' },
  with_doctor: { label: 'With doctor', variant: 'primary' },
  completed: { label: 'Completed', variant: 'success' },
  no_show: { label: 'No-show', variant: 'danger' },
});

export const AVAILABILITY_META = Object.freeze({
  available: { label: 'Available', variant: 'success' },
  busy: { label: 'Busy', variant: 'warning' },
  on_break: { label: 'On break', variant: 'info' },
  off: { label: 'Off', variant: 'neutral' },
});

const WAITING_STATUSES = [QUEUE_STATUS.ARRIVED, QUEUE_STATUS.WAITING];
const CHECKED_IN_STATUSES = [...WAITING_STATUSES, QUEUE_STATUS.WITH_DOCTOR, QUEUE_STATUS.COMPLETED];

/** Active visits first (waiting longest on top), then expected, then closed. */
const STATUS_ORDER = {
  waiting: 0,
  arrived: 1,
  with_doctor: 2,
  expected: 3,
  completed: 4,
  no_show: 5,
};

/**
 * Apply local (optimistic) check-ins to the server queue and recompute wait times.
 * @param {object[]} queue server queue
 * @param {Record<string, string>} checkIns visit id -> ISO arrival time
 */
export const applyCheckIns = (queue = [], checkIns = {}, now = Date.now()) =>
  queue
    .map((visit) => {
      const arrivalAt = checkIns[visit.id];
      if (!arrivalAt || visit.status !== QUEUE_STATUS.EXPECTED) return visit;
      return {
        ...visit,
        status: QUEUE_STATUS.ARRIVED,
        arrivalAt,
        waitMinutes: Math.max(0, Math.round((now - new Date(arrivalAt).getTime()) / MINUTE_MS)),
      };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (WAITING_STATUSES.includes(a.status) ? (b.waitMinutes ?? 0) - (a.waitMinutes ?? 0) : 0) ||
        a.token.localeCompare(b.token, undefined, { numeric: true }),
    );

export const isLongWait = (visit) =>
  WAITING_STATUSES.includes(visit.status) && (visit.waitMinutes ?? 0) > LONG_WAIT_MINUTES;

export const canCheckIn = (visit) => visit.status === QUEUE_STATUS.EXPECTED;

/** Queue figures recomputed from the (possibly optimistic) queue. */
export const summarizeQueue = (queue = []) => {
  const checkedIn = queue.filter((visit) => CHECKED_IN_STATUSES.includes(visit.status));
  const waits = checkedIn
    .map((visit) => visit.waitMinutes)
    .filter((value) => typeof value === 'number');
  return {
    checkedIn: checkedIn.length,
    waitingNow: queue.filter((visit) => WAITING_STATUSES.includes(visit.status)).length,
    longWaits: queue.filter(isLongWait).length,
    avgWaitMinutes: waits.length
      ? Math.round(waits.reduce((sum, value) => sum + value, 0) / waits.length)
      : 0,
  };
};

/** Five KPI cards (appointments, checked in, waiting, average wait, walk-ins). */
export const buildFrontDeskKpis = (stats = {}, queueSummary = {}) => [
  {
    key: 'appointments',
    title: 'Appointments today',
    value: stats.appointmentsToday ?? 0,
    description: stats.noShows ? `${stats.noShows} no-show` : 'Booked visits',
    icon: CalendarDays,
    tone: 'primary',
  },
  {
    key: 'checked-in',
    title: 'Checked in',
    value: queueSummary.checkedIn ?? 0,
    description: 'Including walk-ins',
    icon: UserCheck,
    tone: 'success',
  },
  {
    key: 'waiting',
    title: 'Waiting now',
    value: queueSummary.waitingNow ?? 0,
    description: queueSummary.longWaits
      ? `${queueSummary.longWaits} over ${LONG_WAIT_MINUTES} min`
      : 'In the waiting area',
    icon: Hourglass,
    tone: queueSummary.longWaits ? 'warning' : 'info',
  },
  {
    key: 'avg-wait',
    title: 'Avg wait',
    value: `${queueSummary.avgWaitMinutes ?? 0} min`,
    description: 'Arrival to consultation',
    icon: Timer,
    tone: (queueSummary.avgWaitMinutes ?? 0) > LONG_WAIT_MINUTES ? 'warning' : 'purple',
  },
  {
    key: 'walk-ins',
    title: 'Walk-ins',
    value: stats.walkIns ?? 0,
    description: 'Unbooked arrivals today',
    icon: Footprints,
    tone: 'accent',
  },
];

export const HOURLY_SERIES = [
  { key: 'booked', label: 'Booked' },
  { key: 'walkIns', label: 'Walk-ins' },
];

/** "09:00" style label for an hour of the day. */
export const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`;

export const formatNextSlot = (doctor) => {
  if (doctor.status === 'off') return 'Not today';
  return doctor.nextFreeSlot ? formatTime(doctor.nextFreeSlot) : 'Fully booked';
};
