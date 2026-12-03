import { Link } from '@/routes/workspaceNavigation';
import { Building2, DoorOpen, GraduationCap, Mail, Phone } from 'lucide-react';
import { Avatar, Badge, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatExperience } from '../doctorHelpers';
import DoctorRating from './DoctorRating';
import styles from './DoctorProfileHeader.module.css';

/** Identity block at the top of the doctor details page. */
const DoctorProfileHeader = ({ doctor, actions }) => (
  <section className={styles.header} aria-labelledby="doctor-name">
    <Avatar name={doctor.name} src={doctor.avatar} size="xl" className={styles.avatar} />
    <div className={styles.body}>
      <div className={styles.titleRow}>
        <h2 id="doctor-name" className={styles.name}>
          {doctor.name}
        </h2>
        <StatusBadge status={doctor.status} />
        {doctor.isDepartmentHead && <Badge variant="purple">Head of department</Badge>}
      </div>
      <p className={styles.subtitle}>
        {doctor.specialization}
        <span aria-hidden="true"> · </span>
        {formatExperience(doctor.experience)} experience
        <span aria-hidden="true"> · </span>
        <DoctorRating rating={doctor.rating} />
      </p>
      <ul className={styles.meta} aria-label="Contact and location">
        <li>
          <Building2 size={15} aria-hidden="true" />
          {doctor.departmentId ? (
            <Link to={buildPath(ROUTES.DEPARTMENT_DETAILS, { id: doctor.departmentId })}>
              {doctor.departmentName}
            </Link>
          ) : (
            '—'
          )}
        </li>
        <li>
          <GraduationCap size={15} aria-hidden="true" />
          {doctor.qualification || '—'}
        </li>
        <li>
          <DoorOpen size={15} aria-hidden="true" />
          {doctor.room || 'No room assigned'}
        </li>
        <li>
          <Mail size={15} aria-hidden="true" />
          <a href={`mailto:${doctor.email}`}>{doctor.email}</a>
        </li>
        <li>
          <Phone size={15} aria-hidden="true" />
          <a href={`tel:${String(doctor.phone ?? '').replace(/\s+/g, '')}`}>
            {doctor.phone || '—'}
          </a>
        </li>
      </ul>
    </div>
    {actions && <div className={styles.actions}>{actions}</div>}
  </section>
);

export default DoctorProfileHeader;
