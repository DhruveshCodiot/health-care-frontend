import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { CalendarClock } from 'lucide-react';
import Badge, { StatusBadge } from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatTime } from '@/utils/formatDate';
import { SCHEDULE_POSITION_LABEL, annotateSchedule } from '../../utils/doctor';
import styles from './Doctor.module.css';

/**
 * Today's clinic as a vertical timeline. The visit in progress and the next open visit are
 * highlighted (with a text label, not colour alone).
 * @param {{ schedule: object[], now?: number }} props
 */
const ScheduleTimeline = ({ schedule = [], now }) => {
  const items = useMemo(() => annotateSchedule(schedule, now ?? Date.now()), [schedule, now]);

  return (
    <Card
      title="Today's Schedule"
      subtitle={`${schedule.length} appointment${schedule.length === 1 ? '' : 's'}`}
      actions={
        <Button size="sm" variant="ghost" to={ROUTES.APPOINTMENTS}>
          Calendar
        </Button>
      }
    >
      {items.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarClock}
          title="No clinic today"
          description="You have no outpatient appointments booked for today."
        />
      ) : (
        <ol className={styles.timeline} aria-label="Today's appointments">
          {items.map((item) => {
            const marker = SCHEDULE_POSITION_LABEL[item.position];
            return (
              <li
                key={item.id}
                className={clsx(styles.timelineItem, styles[`position-${item.position}`])}
                aria-current={item.position === 'current' ? 'time' : undefined}
              >
                <time className={styles.timelineTime} dateTime={item.date}>
                  {formatTime(item.date)}
                </time>
                <span className={styles.timelineDot} aria-hidden="true" />
                <div className={styles.timelineBody}>
                  <div className={styles.timelineHeading}>
                    <Link
                      to={buildPath(ROUTES.APPOINTMENT_DETAILS, { id: item.id })}
                      className={styles.patientLink}
                    >
                      {item.patientName}
                    </Link>
                    {marker && (
                      <Badge variant={item.position === 'current' ? 'primary' : 'info'} size="sm">
                        {marker}
                      </Badge>
                    )}
                  </div>
                  <span className={styles.muted}>
                    {item.type} · {item.duration} min · {item.reason}
                  </span>
                  <span className={styles.timelineStatus}>
                    <StatusBadge status={item.status} size="sm" />
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
};

export default ScheduleTimeline;
