import { Link } from '@/routes/workspaceNavigation';
import { Mail, MapPin, Phone, UserRound } from 'lucide-react';
import { Badge, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import styles from './DepartmentHeader.module.css';

/** Department identity block: name, code, description and contact details. */
const DepartmentHeader = ({ department, actions }) => (
  <section
    className={styles.header}
    style={{ '--department-color': department.color }}
    aria-labelledby="department-name"
  >
    <span className={styles.code} aria-hidden="true">
      {department.code}
    </span>
    <div className={styles.body}>
      <div className={styles.titleRow}>
        <h2 id="department-name" className={styles.name}>
          {department.name}
        </h2>
        <Badge variant="neutral" size="sm">
          {department.code}
        </Badge>
        <StatusBadge status={department.status} size="sm" />
      </div>
      {department.description && <p className={styles.description}>{department.description}</p>}
      <ul className={styles.meta} aria-label="Department contact details">
        <li>
          <UserRound size={15} aria-hidden="true" />
          {department.headDoctorId && department.headDoctorName ? (
            <span>
              Head:{' '}
              <Link to={buildPath(ROUTES.DOCTOR_DETAILS, { id: department.headDoctorId })}>
                {department.headDoctorName}
              </Link>
            </span>
          ) : (
            'No head assigned'
          )}
        </li>
        <li>
          <MapPin size={15} aria-hidden="true" />
          {department.floor}
        </li>
        {department.phone && (
          <li>
            <Phone size={15} aria-hidden="true" />
            <a href={`tel:${department.phone.replace(/\s+/g, '')}`}>{department.phone}</a>
          </li>
        )}
        {department.email && (
          <li>
            <Mail size={15} aria-hidden="true" />
            <a href={`mailto:${department.email}`}>{department.email}</a>
          </li>
        )}
      </ul>
    </div>
    {actions && <div className={styles.actions}>{actions}</div>}
  </section>
);

export default DepartmentHeader;
