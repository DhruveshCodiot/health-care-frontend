import { ClipboardCheck } from 'lucide-react';
import { Button, Drawer } from '@/components/common';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDateTime } from '@/utils/formatDate';
import { PRESCRIPTION_STATUS } from '../pharmacyConstants';
import PrescriptionStatusBadge from './PrescriptionStatusBadge';
import styles from './Pharmacy.module.css';

/**
 * Prescription details with the dispense action for pending prescriptions.
 * @param {{ prescription: object, onClose: () => void, canWrite: boolean, dispensing: boolean, onDispense: Function }} props
 */
const PrescriptionDrawer = ({ prescription, onClose, canWrite, dispensing, onDispense }) => {
  const pending = prescription.status === PRESCRIPTION_STATUS.PENDING;

  return (
    <Drawer
      open
      onClose={onClose}
      title={`Prescription ${prescription.id}`}
      subtitle={formatDateTime(prescription.prescribedAt)}
      footer={
        canWrite && pending ? (
          <div className={styles.drawerActions}>
            <Button
              icon={ClipboardCheck}
              loading={dispensing}
              onClick={() => onDispense(prescription)}
            >
              Dispense
            </Button>
          </div>
        ) : null
      }
    >
      <section className={styles.section} aria-label="Prescription details">
        <dl className="detail-list">
          <div>
            <dt>Patient</dt>
            <dd>
              {prescription.patientName}
              <span className="text-muted"> · {prescription.patientId}</span>
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <PrescriptionStatusBadge status={prescription.status} />
            </dd>
          </div>
          <div>
            <dt>Prescribed by</dt>
            <dd>{prescription.doctorName}</dd>
          </div>
          <div>
            <dt>Department</dt>
            <dd>{prescription.departmentName}</dd>
          </div>
          {prescription.dispensedAt && (
            <div>
              <dt>Dispensed</dt>
              <dd>
                {formatDateTime(prescription.dispensedAt)} · {prescription.dispensedBy}
              </dd>
            </div>
          )}
          <div>
            <dt>Estimated cost</dt>
            <dd>{formatCurrency(prescription.totalAmount)}</dd>
          </div>
          {prescription.notes && (
            <div className={styles.fullRow}>
              <dt>Notes</dt>
              <dd>{prescription.notes}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className={styles.section} aria-label="Medicines">
        <h3 className={styles.sectionTitle}>Medicines ({prescription.itemsCount})</h3>
        <ul className={styles.items}>
          {prescription.items.map((item) => (
            <li key={item.medicineId} className={styles.item}>
              <div className={styles.cell}>
                <span className={styles.primary}>{item.medicineName}</span>
                <span className={styles.secondary}>
                  {item.dosage} · {item.frequency} · {item.durationDays} days
                </span>
              </div>
              <span className={styles.itemQuantity}>× {item.quantity}</span>
            </li>
          ))}
        </ul>
      </section>
    </Drawer>
  );
};

export default PrescriptionDrawer;
