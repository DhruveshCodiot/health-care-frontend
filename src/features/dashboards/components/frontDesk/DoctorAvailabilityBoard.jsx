import { Clock, DoorOpen, Stethoscope, Users } from 'lucide-react';
import clsx from 'clsx';
import Avatar from '@/components/common/Avatar';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { ROUTES } from '@/constants/routes';
import { AVAILABILITY_META, formatNextSlot } from '../../utils/frontDesk';
import styles from './FrontDesk.module.css';

/**
 * Who can take the next patient: status, room, next free slot and current queue length.
 * @param {{ doctors: object[] }} props
 */
const DoctorAvailabilityBoard = ({ doctors = [] }) => (
  <Card
    title="Doctor Availability"
    subtitle="Next free slot and waiting patients"
    actions={
      <Button size="sm" variant="ghost" to={ROUTES.DOCTORS}>
        All doctors
      </Button>
    }
  >
    {doctors.length === 0 ? (
      <EmptyState compact icon={Stethoscope} title="No doctors on the board" />
    ) : (
      <ul className={styles.board} aria-label="Doctor availability">
        {doctors.map((doctor) => {
          const meta = AVAILABILITY_META[doctor.status] ?? AVAILABILITY_META.off;
          return (
            <li
              key={doctor.id}
              className={clsx(styles.doctorTile, styles[`availability-${doctor.status}`])}
            >
              <div className={styles.doctorHeader}>
                <Avatar name={doctor.name} size="sm" />
                <div className={styles.stack}>
                  <span className={styles.strong}>{doctor.name}</span>
                  <span className={styles.muted}>{doctor.departmentName}</span>
                </div>
                <Badge variant={meta.variant} size="sm" dot>
                  {doctor.note ? `${meta.label} · ${doctor.note}` : meta.label}
                </Badge>
              </div>
              <dl className={styles.doctorFacts}>
                <div>
                  <dt>
                    <DoorOpen size={13} aria-hidden="true" />
                    Room
                  </dt>
                  <dd>{doctor.room}</dd>
                </div>
                <div>
                  <dt>
                    <Clock size={13} aria-hidden="true" />
                    Next free
                  </dt>
                  <dd>{formatNextSlot(doctor)}</dd>
                </div>
                <div>
                  <dt>
                    <Users size={13} aria-hidden="true" />
                    Waiting
                  </dt>
                  <dd>{doctor.patientsWaiting}</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    )}
  </Card>
);

export default DoctorAvailabilityBoard;
