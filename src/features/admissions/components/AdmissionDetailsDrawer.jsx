import { ArrowRightLeft, LogOut } from 'lucide-react';
import { Avatar, Button, Drawer, StatusBadge } from '@/components/common';
import { ADMISSION_STATUS } from '@/constants/status';
import { formatDate, formatDateTime } from '@/utils/formatDate';
import { DISCHARGE_CONDITION_LABELS } from '../admissionConstants';
import { formatLengthOfStay, patientDemographics } from '../admissionUtils';
import AdmissionTypeBadge from './AdmissionTypeBadge';
import styles from './Admissions.module.css';

/**
 * Read-only admission record with quick actions for active admissions.
 * @param {{ admission: object|null, onClose: () => void, canWrite: boolean, onDischarge: Function, onTransfer: Function }} props
 */
const AdmissionDetailsDrawer = ({ admission, onClose, canWrite, onDischarge, onTransfer }) => {
  if (!admission) return null;
  const active = admission.status === ADMISSION_STATUS.ADMITTED;

  const footer =
    canWrite && active ? (
      <div className={styles.drawerActions}>
        <Button variant="outline" icon={ArrowRightLeft} onClick={() => onTransfer(admission)}>
          Transfer
        </Button>
        <Button variant="danger" icon={LogOut} onClick={() => onDischarge(admission)}>
          Discharge
        </Button>
      </div>
    ) : null;

  return (
    <Drawer
      open
      onClose={onClose}
      title={`Admission ${admission.id}`}
      subtitle={admission.departmentName}
      footer={footer}
    >
      <div className={styles.drawerHeader}>
        <Avatar name={admission.patientName} size="lg" />
        <div className={styles.cell}>
          <span className={styles.primary}>{admission.patientName}</span>
          <span className={styles.secondary}>
            {[admission.patientId, patientDemographics(admission)].filter(Boolean).join(' · ')}
          </span>
        </div>
        <StatusBadge status={admission.status} />
      </div>

      <section className={styles.drawerSection} aria-label="Placement">
        <h3 className={styles.sectionTitle}>Placement</h3>
        <dl className="detail-list">
          <div>
            <dt>Department</dt>
            <dd>{admission.departmentName}</dd>
          </div>
          <div>
            <dt>Ward / Bed</dt>
            <dd>
              {admission.ward} · {admission.bedNumber}
            </dd>
          </div>
          <div>
            <dt>Attending doctor</dt>
            <dd>{admission.doctorName}</dd>
          </div>
          <div>
            <dt>Admission type</dt>
            <dd>
              <AdmissionTypeBadge type={admission.admissionType} />
            </dd>
          </div>
          <div>
            <dt>Admitted</dt>
            <dd>{formatDateTime(admission.admittedAt)}</dd>
          </div>
          <div>
            <dt>Length of stay</dt>
            <dd>{formatLengthOfStay(admission.lengthOfStay)}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.drawerSection} aria-label="Clinical details">
        <h3 className={styles.sectionTitle}>Clinical details</h3>
        <dl className="detail-list">
          <div className={styles.fullRow}>
            <dt>Reason for admission</dt>
            <dd className={styles.prose}>{admission.reason}</dd>
          </div>
          <div className={styles.fullRow}>
            <dt>Provisional diagnosis</dt>
            <dd>{admission.diagnosis || '—'}</dd>
          </div>
        </dl>
      </section>

      {!active && (
        <section className={styles.drawerSection} aria-label="Discharge">
          <h3 className={styles.sectionTitle}>Discharge</h3>
          <dl className="detail-list">
            <div>
              <dt>Discharged</dt>
              <dd>{formatDateTime(admission.dischargedAt)}</dd>
            </div>
            <div>
              <dt>Condition</dt>
              <dd>{DISCHARGE_CONDITION_LABELS[admission.dischargeCondition] ?? '—'}</dd>
            </div>
            <div>
              <dt>Follow-up</dt>
              <dd>{formatDate(admission.followUpDate)}</dd>
            </div>
          </dl>
          {admission.dischargeSummary && (
            <p className={styles.summary}>{admission.dischargeSummary}</p>
          )}
        </section>
      )}
    </Drawer>
  );
};

export default AdmissionDetailsDrawer;
