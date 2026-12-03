import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { CalendarPlus, CalendarX2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, EmptyState, ErrorState, StatusBadge } from '@/components/common';
import { STATUS_META } from '@/constants/status';
import { formatTime } from '@/utils/formatDate';
import { WEEKDAY_LABELS } from '../appointmentConstants';
import { buildMonthGrid, formatTimeRange, toDateKey } from '../appointmentUtils';
import { formatDayTitle, formatMonthTitle } from '../calendarFormat';
import styles from './AppointmentCalendar.module.css';

const MAX_VISIBLE_CHIPS = 3;

const statusVariant = (status) => STATUS_META[status]?.variant ?? 'neutral';

/** Default selected day for a month: today when visible, otherwise the 1st. */
const defaultDayFor = (month) => {
  const todayKey = toDateKey(new Date());
  return todayKey.slice(0, 7) === toDateKey(month).slice(0, 7) ? todayKey : toDateKey(month);
};

/**
 * Month grid built from scratch (no calendar dependency) plus an agenda for the selected day.
 *
 * @param {{ month: Date, appointmentsByDay: Record<string, Array<object>>, total: number,
 *   loading: boolean, error?: { message: string }|null, onRetry: () => void,
 *   onPrevious: () => void, onNext: () => void, onToday: () => void,
 *   onOpenAppointment: (appointment: object) => void, onCreate?: (dateKey: string) => void }} props
 */
const AppointmentCalendar = ({
  month,
  appointmentsByDay,
  total,
  loading,
  error,
  onRetry,
  onPrevious,
  onNext,
  onToday,
  onOpenAppointment,
  onCreate,
}) => {
  const [selectedKey, setSelectedKey] = useState(null);
  const weeks = useMemo(() => buildMonthGrid(month), [month]);
  const monthKey = toDateKey(month).slice(0, 7);
  const activeKey = selectedKey?.slice(0, 7) === monthKey ? selectedKey : defaultDayFor(month);
  const agenda = appointmentsByDay[activeKey] ?? [];
  const isPastDay = activeKey < toDateKey(new Date());
  const monthTitle = formatMonthTitle(month);

  return (
    <div className={styles.layout}>
      <section
        className={styles.calendar}
        aria-labelledby="calendar-title"
        aria-busy={loading || undefined}
      >
        <header className={styles.header}>
          <div>
            <h2 id="calendar-title" className={styles.title}>
              {monthTitle}
            </h2>
            <p className={styles.subtitle}>
              {loading ? 'Loading appointments…' : `${total} appointment(s) this view`}
            </p>
          </div>
          <div className={styles.nav}>
            <Button variant="outline" size="sm" onClick={onToday}>
              Today
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              icon={ChevronLeft}
              aria-label="Previous month"
              onClick={onPrevious}
            />
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              icon={ChevronRight}
              aria-label="Next month"
              onClick={onNext}
            />
          </div>
        </header>

        {loading && (
          <div className={styles.progress} role="progressbar" aria-label="Loading appointments" />
        )}

        {error ? (
          <ErrorState title="Unable to load calendar" message={error.message} onRetry={onRetry} />
        ) : (
          <div className={styles.scroll}>
            <table className={clsx(styles.grid, loading && styles.dimmed)}>
              <caption className="sr-only">Appointments for {monthTitle}</caption>
              <thead>
                <tr>
                  {WEEKDAY_LABELS.map((label) => (
                    <th key={label} scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={week[0].key}>
                    {week.map((day) => {
                      const items = appointmentsByDay[day.key] ?? [];
                      const hidden = items.length - MAX_VISIBLE_CHIPS;
                      const selected = day.key === activeKey;
                      return (
                        <td
                          key={day.key}
                          className={clsx(
                            styles.day,
                            !day.inMonth && styles.outside,
                            day.isWeekend && styles.weekend,
                            selected && styles.selected,
                          )}
                        >
                          <button
                            type="button"
                            className={clsx(styles.dayButton, day.isToday && styles.today)}
                            onClick={() => setSelectedKey(day.key)}
                            aria-pressed={selected}
                            aria-label={`${formatDayTitle(day.date)}, ${items.length} appointment(s)`}
                          >
                            <span className={styles.dayNumber}>{day.day}</span>
                            {items.length > 0 && (
                              <span className={styles.count}>{items.length}</span>
                            )}
                          </button>
                          <ul className={styles.chips}>
                            {items.slice(0, MAX_VISIBLE_CHIPS).map((appointment) => (
                              <li key={appointment.id}>
                                <button
                                  type="button"
                                  className={clsx(
                                    styles.chip,
                                    styles[statusVariant(appointment.status)],
                                  )}
                                  onClick={() => onOpenAppointment(appointment)}
                                  title={`${formatTimeRange(appointment)} · ${appointment.patientName} · ${appointment.doctorName}`}
                                >
                                  <span className={styles.chipTime}>
                                    {formatTime(appointment.date)}
                                  </span>
                                  <span className={styles.chipName}>{appointment.patientName}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                          {hidden > 0 && (
                            <button
                              type="button"
                              className={styles.more}
                              onClick={() => setSelectedKey(day.key)}
                            >
                              +{hidden} more
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <aside className={styles.agenda} aria-labelledby="agenda-title">
        <header className={styles.agendaHeader}>
          <div>
            <h2 id="agenda-title" className={styles.agendaTitle}>
              {formatDayTitle(new Date(`${activeKey}T00:00`))}
            </h2>
            <p className={styles.subtitle}>{agenda.length} appointment(s)</p>
          </div>
          {onCreate && !isPastDay && (
            <Button
              size="sm"
              variant="outline"
              icon={CalendarPlus}
              onClick={() => onCreate(activeKey)}
            >
              Book
            </Button>
          )}
        </header>
        {agenda.length === 0 ? (
          <EmptyState
            compact
            icon={CalendarX2}
            title="No appointments scheduled"
            description={loading ? 'Loading…' : 'Nothing booked for this day.'}
          />
        ) : (
          <ul className={styles.agendaList}>
            {agenda.map((appointment) => (
              <li key={appointment.id}>
                <button
                  type="button"
                  className={styles.agendaItem}
                  onClick={() => onOpenAppointment(appointment)}
                >
                  <span
                    className={clsx(styles.agendaBar, styles[statusVariant(appointment.status)])}
                    aria-hidden="true"
                  />
                  <span className={styles.agendaBody}>
                    <span className={styles.agendaTime}>{formatTimeRange(appointment)}</span>
                    <span className={styles.agendaPatient}>{appointment.patientName}</span>
                    <span className={styles.agendaMeta}>
                      {appointment.doctorName} · {appointment.type}
                    </span>
                  </span>
                  <StatusBadge status={appointment.status} size="sm" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
};

export default AppointmentCalendar;
