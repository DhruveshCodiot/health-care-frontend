import { ArrowRight, CalendarPlus, Pencil } from 'lucide-react';
import { Avatar, Badge, Button, Drawer, StatusBadge } from '@/components/common';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatDate } from '@/utils/formatDate';
import { formatAddress, formatAge, formatGender } from '../patientUtils';
import styles from './PatientQuickView.module.css';

/** Slide-over summary of a patient opened from the list. */
const PatientQuickView = ({ patient, open, onClose, canEdit, canBook }) => {
  if (!patient) return null;
  const detailsPath = buildPath(ROUTES.PATIENT_DETAILS, { id: patient.id });

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Patient summary"
      subtitle={patient.id}
      footer={
        <div className={styles.footer}>
          {canEdit && (
            <Button
              variant="outline"
              icon={Pencil}
              to={buildPath(ROUTES.PATIENT_EDIT, { id: patient.id })}
            >
              Edit
            </Button>
          )}
          <Button iconRight={ArrowRight} to={detailsPath}>
            Full profile
          </Button>
        </div>
      }
    >
      <div className={styles.hero}>
        <Avatar name={patient.name} size="lg" />
        <div className={styles.heroText}>
          <h3 className={styles.name}>{patient.name}</h3>
          <p className="text-muted">
            {formatGender(patient.gender)} · {formatAge(patient.age)}
            {patient.bloodGroup && ` · ${patient.bloodGroup}`}
          </p>
          <StatusBadge status={patient.status} />
        </div>
      </div>

      {canBook && (
        <Button
          variant="secondary"
          size="sm"
          icon={CalendarPlus}
          fullWidth
          to={`${ROUTES.APPOINTMENT_NEW}?patientId=${encodeURIComponent(patient.id)}`}
        >
          Book appointment
        </Button>
      )}

      <section className={styles.section} aria-labelledby="quick-view-contact">
        <h4 id="quick-view-contact" className={styles.sectionTitle}>
          Contact
        </h4>
        <dl className={styles.list}>
          <div>
            <dt>Phone</dt>
            <dd className="mono">{patient.phone || '—'}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{patient.email || '—'}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>{formatAddress(patient.address)}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="quick-view-care">
        <h4 id="quick-view-care" className={styles.sectionTitle}>
          Care
        </h4>
        <dl className={styles.list}>
          <div>
            <dt>Assigned doctor</dt>
            <dd>{patient.doctorName || '—'}</dd>
          </div>
          <div>
            <dt>Department</dt>
            <dd>{patient.departmentName || '—'}</dd>
          </div>
          <div>
            <dt>Last visit</dt>
            <dd>{formatDate(patient.lastVisit)}</dd>
          </div>
          <div>
            <dt>Registered</dt>
            <dd>{formatDate(patient.createdAt)}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="quick-view-medical">
        <h4 id="quick-view-medical" className={styles.sectionTitle}>
          Medical alerts
        </h4>
        <div className={styles.tags}>
          {patient.allergies?.length ? (
            patient.allergies.map((allergy) => (
              <Badge key={allergy} variant="danger" size="sm">
                {allergy}
              </Badge>
            ))
          ) : (
            <span className="text-muted">No known allergies</span>
          )}
        </div>
        {patient.conditions?.length > 0 && (
          <div className={styles.tags}>
            {patient.conditions.map((condition) => (
              <Badge key={condition} variant="warning" size="sm">
                {condition}
              </Badge>
            ))}
          </div>
        )}
      </section>
    </Drawer>
  );
};

export default PatientQuickView;
