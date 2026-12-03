import { memo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { CalendarClock, DoorOpen, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Avatar, Badge, Button, DropdownMenu, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatCurrency, formatNumber } from '@/utils/formatCurrency';
import { formatExperience } from '../doctorHelpers';
import DoctorRating from './DoctorRating';
import styles from './DoctorCard.module.css';

/**
 * Doctor summary card. The name link stretches over the whole card so it is one keyboard
 * stop; the optional actions menu sits above the link layer.
 *
 * @param {{ doctor: object, onEdit?: (doctor) => void, onDelete?: (doctor) => void, isHead?: boolean }} props
 */
const DoctorCard = ({ doctor, onEdit, onDelete, isHead = false }) => {
  const actions = [
    onEdit && { key: 'edit', label: 'Edit doctor', icon: Pencil, onClick: () => onEdit(doctor) },
    onDelete && {
      key: 'delete',
      label: 'Delete doctor',
      icon: Trash2,
      danger: true,
      onClick: () => onDelete(doctor),
    },
  ].filter(Boolean);

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <Avatar name={doctor.name} src={doctor.avatar} size="lg" />
        <div className={styles.identity}>
          <h3 className={styles.name}>
            <Link to={buildPath(ROUTES.DOCTOR_DETAILS, { id: doctor.id })} className={styles.link}>
              {doctor.name}
            </Link>
          </h3>
          <p className={styles.specialization}>{doctor.specialization}</p>
        </div>
        {actions.length > 0 && (
          <div className={styles.menu}>
            <DropdownMenu
              label={`Actions for ${doctor.name}`}
              width={180}
              items={actions}
              trigger={({ triggerProps }) => (
                <Button
                  size="sm"
                  variant="ghost"
                  iconOnly
                  icon={MoreVertical}
                  aria-label={`Actions for ${doctor.name}`}
                  {...triggerProps}
                />
              )}
            />
          </div>
        )}
      </header>

      <div className={styles.badges}>
        <StatusBadge status={doctor.status} size="sm" />
        {isHead && (
          <Badge variant="purple" size="sm">
            Head of department
          </Badge>
        )}
        <span className={styles.rating}>
          <DoctorRating rating={doctor.rating} />
        </span>
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>Department</dt>
          <dd className={styles.truncate}>{doctor.departmentName || '—'}</dd>
        </div>
        <div>
          <dt>Experience</dt>
          <dd>{formatExperience(doctor.experience)}</dd>
        </div>
        <div>
          <dt>Today</dt>
          <dd>
            <CalendarClock size={14} aria-hidden="true" className={styles.factIcon} />
            {formatNumber(doctor.appointmentsToday ?? 0)} appts
          </dd>
        </div>
        <div>
          <dt>Total appts</dt>
          <dd>{formatNumber(doctor.appointmentsTotal ?? 0)}</dd>
        </div>
      </dl>

      <footer className={styles.footer}>
        <span className={styles.room}>
          <DoorOpen size={14} aria-hidden="true" />
          {doctor.room || 'No room assigned'}
        </span>
        <span className={styles.fee}>
          {formatCurrency(doctor.consultationFee, { compact: false })}
          <span className={styles.feeLabel}> / visit</span>
        </span>
      </footer>
    </article>
  );
};

export default memo(DoctorCard);
