import { memo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { CalendarClock, MapPin, Stethoscope, UserRound, Users } from 'lucide-react';
import { Avatar, ProgressBar } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatNumber } from '@/utils/formatCurrency';
import styles from './DepartmentCard.module.css';

/**
 * Department summary card. The accent colour is data (each department has a brand colour),
 * passed as a CSS custom property so the stylesheet stays token-driven.
 */
const DepartmentCard = ({ department }) => {
  const hasBeds = department.totalBeds > 0;

  return (
    <article className={styles.card} style={{ '--department-color': department.color }}>
      <header className={styles.header}>
        <span className={styles.code} aria-hidden="true">
          {department.code}
        </span>
        <div className={styles.identity}>
          <h3 className={styles.name}>
            <Link
              to={buildPath(ROUTES.DEPARTMENT_DETAILS, { id: department.id })}
              className={styles.link}
            >
              {department.name}
            </Link>
          </h3>
          <p className={styles.location}>
            <MapPin size={13} aria-hidden="true" />
            {department.floor}
          </p>
        </div>
      </header>

      <div className={styles.head}>
        {department.headDoctorName ? (
          <>
            <Avatar name={department.headDoctorName} size="sm" />
            <div className={styles.headText}>
              <span className={styles.headLabel}>Head of department</span>
              <span className={styles.headName}>{department.headDoctorName}</span>
            </div>
          </>
        ) : (
          <>
            <span className={styles.headPlaceholder} aria-hidden="true">
              <UserRound size={16} />
            </span>
            <span className={styles.headLabel}>No head assigned</span>
          </>
        )}
      </div>

      <dl className={styles.stats}>
        <div>
          <dt>
            <Stethoscope size={13} aria-hidden="true" /> Doctors
          </dt>
          <dd>{formatNumber(department.doctorsCount)}</dd>
        </div>
        <div>
          <dt>
            <Users size={13} aria-hidden="true" /> Patients
          </dt>
          <dd>{formatNumber(department.patientsCount)}</dd>
        </div>
        <div>
          <dt>
            <CalendarClock size={13} aria-hidden="true" /> Today
          </dt>
          <dd>{formatNumber(department.appointmentsToday ?? 0)}</dd>
        </div>
      </dl>

      <div className={styles.beds}>
        {hasBeds ? (
          <>
            <ProgressBar
              value={department.occupiedBeds}
              max={department.totalBeds}
              variant="auto"
              label="Bed occupancy"
              showValue
              size="sm"
            />
            <p className={styles.bedsMeta}>
              <span>
                <strong>{formatNumber(department.occupiedBeds)}</strong> of{' '}
                {formatNumber(department.totalBeds)} beds occupied
              </span>
              <span>{formatNumber(department.availableBeds)} available</span>
            </p>
          </>
        ) : (
          <p className={styles.outpatient}>
            Outpatient &amp; diagnostic service · no inpatient beds
          </p>
        )}
      </div>
    </article>
  );
};

export default memo(DepartmentCard);
