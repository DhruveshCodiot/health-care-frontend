import { useId } from 'react';
import { Droplet, Eye, ShieldAlert, Stethoscope } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import Badge from '@/components/common/Badge';
import { formatDate } from '@/utils/formatDate';
import { buildPatientMeta } from '../../utils/patientPortal';
import styles from './PatientPortal.module.css';

/**
 * Portal welcome header: who the patient is and the safety-critical facts (blood group, allergies).
 * @param {{ patient: object }} props
 */
const WelcomeCard = ({ patient }) => {
  const titleId = useId();
  return (
    <section className={styles.welcome} aria-labelledby={titleId}>
      <p className={styles.previewNote}>
        <Eye size={14} aria-hidden="true" />
        Staff preview of the patient portal - actions are disabled.
      </p>
      <div className={styles.welcomeMain}>
        <Avatar name={patient.name} size="xl" />
        <div className={styles.welcomeText}>
          <h2 id={titleId} className={styles.welcomeTitle}>
            Welcome back, {patient.firstName}
          </h2>
          <p className={styles.welcomeMeta}>
            {patient.name} · {buildPatientMeta(patient)}
          </p>
          <p className={styles.welcomeMeta}>
            <Stethoscope size={14} aria-hidden="true" />
            {patient.primaryDoctorName} · {patient.departmentName} · Patient since{' '}
            {formatDate(patient.memberSince, 'monthYear')}
          </p>
        </div>
      </div>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Blood group</dt>
          <dd>
            <Badge variant="danger">
              <Droplet size={12} aria-hidden="true" />
              {patient.bloodGroup}
            </Badge>
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Allergies</dt>
          <dd className={styles.badgeList}>
            {patient.allergies.length ? (
              patient.allergies.map((allergy) => (
                <Badge key={allergy} variant="warning">
                  <ShieldAlert size={12} aria-hidden="true" />
                  {allergy}
                </Badge>
              ))
            ) : (
              <Badge variant="success">No known allergies</Badge>
            )}
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Conditions</dt>
          <dd className={styles.badgeList}>
            {patient.conditions.length ? (
              patient.conditions.map((condition) => (
                <Badge key={condition} variant="info">
                  {condition}
                </Badge>
              ))
            ) : (
              <span className={styles.muted}>None recorded</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
};

export default WelcomeCard;
