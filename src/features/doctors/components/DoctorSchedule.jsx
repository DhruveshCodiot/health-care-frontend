import { useMemo } from 'react';
import clsx from 'clsx';
import { CalendarOff } from 'lucide-react';
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '@/components/common';
import { formatDate } from '@/utils/formatDate';
import { formatClock, getTimelineTicks } from '../doctorHelpers';
import styles from './DoctorSchedule.module.css';

const ScheduleSkeleton = () => (
  <div className={styles.grid} aria-hidden="true">
    {Array.from({ length: 7 }, (_, index) => (
      <div key={index} className={styles.row}>
        <Skeleton width={48} />
        <Skeleton height={28} radius="8px" />
        <Skeleton width={90} />
      </div>
    ))}
  </div>
);

/**
 * Weekly availability grid (Mon-Sun timeline) plus the next 7 days' bookings.
 * `rows` and `week` come from `useDoctorSchedule`.
 */
const DoctorSchedule = ({ rows, week, weeklyHours, workingDays, loading, error, onRetry }) => {
  const ticks = useMemo(() => getTimelineTicks(2), []);

  if (error && rows.length === 0) {
    return <ErrorState title="Unable to load schedule" message={error.message} onRetry={onRetry} />;
  }

  return (
    <div className="stack">
      <Card
        title="Weekly availability"
        subtitle={
          loading
            ? 'Loading consulting hours…'
            : `${workingDays} working days · ${weeklyHours.toFixed(1)} hours per week`
        }
      >
        {loading ? (
          <ScheduleSkeleton />
        ) : workingDays === 0 ? (
          <EmptyState
            icon={CalendarOff}
            title="No consulting hours"
            description="This doctor has no working days set."
            compact
          />
        ) : (
          <div className={styles.grid} role="table" aria-label="Weekly availability">
            <div className={clsx(styles.row, styles.headRow)} role="row">
              <span role="columnheader" className={styles.dayHead}>
                Day
              </span>
              <div role="columnheader" className={styles.ticks}>
                <span className="sr-only">Working hours</span>
                {ticks.map((tick) => (
                  <span
                    key={tick.hour}
                    className={styles.tick}
                    style={{ left: `${tick.offset}%` }}
                    aria-hidden="true"
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
              <span role="columnheader" className={styles.hoursHead}>
                Hours
              </span>
            </div>
            {rows.map((row) => (
              <div
                key={row.day}
                className={clsx(styles.row, row.isToday && styles.today)}
                role="row"
              >
                <span role="rowheader" className={styles.day}>
                  <abbr title={row.day}>{row.short}</abbr>
                  {row.isToday && (
                    <>
                      <span className={styles.todayDot} aria-hidden="true" />
                      <span className="sr-only">(today)</span>
                    </>
                  )}
                </span>
                <div role="cell" className={styles.track}>
                  {row.available ? (
                    <span
                      className={clsx(styles.bar, row.onLeave && styles.barLeave)}
                      style={{ left: `${row.offset}%`, width: `${row.width}%` }}
                      title={row.label}
                    >
                      <span className={styles.barLabel}>{row.label}</span>
                    </span>
                  ) : (
                    <span className={styles.off}>Not available</span>
                  )}
                </div>
                <span role="cell" className={styles.hours}>
                  {row.available ? row.length : '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Next 7 days" subtitle="Booked appointments against consulting hours">
        {loading ? (
          <Skeleton count={4} height={36} />
        ) : (
          <ul className={styles.days}>
            {week.map((day) => (
              <li key={day.date} className={clsx(styles.dayCard, !day.available && styles.dayOff)}>
                <span className={styles.dayName}>{formatDate(day.date, 'weekday')}</span>
                <span className={styles.dayDate}>{formatDate(day.date, 'dayMonth')}</span>
                {day.available ? (
                  <>
                    <span className={styles.dayHours}>
                      {formatClock(day.start)} – {formatClock(day.end)}
                    </span>
                    <Badge variant={day.appointments > 0 ? 'primary' : 'neutral'} size="sm">
                      {day.appointments} booked
                    </Badge>
                  </>
                ) : (
                  <span className={styles.dayHours}>Off duty</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default DoctorSchedule;
