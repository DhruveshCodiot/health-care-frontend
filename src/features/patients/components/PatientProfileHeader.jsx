import { AlertTriangle, Calendar, Droplet, Mail, Phone, Stethoscope } from 'lucide-react';
import { Avatar, Badge, StatusBadge } from '@/components/common';
import { formatDate } from '@/utils/formatDate';
import { formatAge, formatGender } from '../patientUtils';
import styles from './PatientProfileHeader.module.css';

/** Identity card at the top of the patient details page. */
const PatientProfileHeader = ({ patient, actions }) => {
  const facts = [
    { key: 'phone', icon: Phone, label: 'Phone', value: patient.phone, mono: true },
    { key: 'email', icon: Mail, label: 'Email', value: patient.email },
    {
      key: 'doctor',
      icon: Stethoscope,
      label: 'Assigned doctor',
      value: patient.doctorName,
      hint: patient.departmentName,
    },
    { key: 'visit', icon: Calendar, label: 'Last visit', value: formatDate(patient.lastVisit) },
  ];

  return (
    <section className={styles.card} aria-labelledby="patient-name">
      <div className={styles.top}>
        <div className={styles.identity}>
          <Avatar name={patient.name} size="xl" />
          <div className={styles.text}>
            <div className={styles.titleRow}>
              <h2 id="patient-name" className={styles.name}>
                {patient.name}
              </h2>
              <StatusBadge status={patient.status} />
            </div>
            <p className={styles.meta}>
              <span className="mono">{patient.id}</span>
              <span aria-hidden="true">·</span>
              <span>{formatGender(patient.gender)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {formatAge(patient.age)} (DOB {formatDate(patient.dateOfBirth)})
              </span>
              {patient.bloodGroup && (
                <Badge variant="danger" size="sm">
                  <Droplet size={11} aria-hidden="true" /> {patient.bloodGroup}
                </Badge>
              )}
            </p>
          </div>
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>

      {patient.allergies?.length > 0 && (
        <div className={styles.alert} role="note">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            <strong>Allergies:</strong> {patient.allergies.join(', ')}
          </span>
        </div>
      )}

      <dl className={styles.facts}>
        {facts.map(({ key, icon: Icon, label, value, hint, mono }) => (
          <div key={key} className={styles.fact}>
            <span className={styles.factIcon} aria-hidden="true">
              <Icon size={16} />
            </span>
            <div className={styles.factText}>
              <dt>{label}</dt>
              <dd className={mono ? 'mono' : undefined}>{value || '—'}</dd>
              {hint && <dd className={styles.hint}>{hint}</dd>}
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default PatientProfileHeader;
