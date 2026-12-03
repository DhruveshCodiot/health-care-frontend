import { formatDateTime } from '@/utils/formatDate';
import styles from './Admissions.module.css';

/** Read-only summary of the admission an action applies to (shown at the top of action modals). */
const AdmissionContext = ({ admission }) => (
  <dl className={styles.context}>
    <div>
      <dt>Patient</dt>
      <dd>{admission.patientName}</dd>
    </div>
    <div>
      <dt>Current bed</dt>
      <dd>
        {admission.bedNumber} · {admission.departmentName}
      </dd>
    </div>
    <div>
      <dt>Admitted</dt>
      <dd>{formatDateTime(admission.admittedAt)}</dd>
    </div>
  </dl>
);

export default AdmissionContext;
