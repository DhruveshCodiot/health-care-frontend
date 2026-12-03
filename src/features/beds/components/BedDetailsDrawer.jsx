import clsx from 'clsx';
import { ArrowRightLeft, LogOut, UserPlus } from 'lucide-react';
import { Button, Drawer, StatusBadge } from '@/components/common';
import { BED_STATUS, STATUS_META } from '@/constants/status';
import { formatCurrency } from '@/utils/formatCurrency';
import { formatDateTime, formatRelativeTime } from '@/utils/formatDate';
import AdmissionTypeBadge from '@/features/admissions/components/AdmissionTypeBadge';
import { ASSIGNABLE_BED_STATUSES, BED_STATUS_ACTIONS, BED_STATUS_ICON } from '../bedConstants';
import styles from './Beds.module.css';

const STATUS_HINT = {
  [BED_STATUS.AVAILABLE]: 'Clean and ready for a new admission.',
  [BED_STATUS.OCCUPIED]: 'Discharge or transfer the patient to release this bed.',
  [BED_STATUS.RESERVED]: 'Held for an expected admission.',
  [BED_STATUS.CLEANING]: 'Awaiting housekeeping before reuse.',
  [BED_STATUS.MAINTENANCE]: 'Out of service until maintenance is complete.',
};

/**
 * Bed details and actions.
 * @param {{ bed: object, onClose: () => void, canManageBeds: boolean, canAdmit: boolean, pendingStatus: string|null,
 *   onChangeStatus: (status: string) => void, onAssign: () => void, onDischarge: () => void, onTransfer: () => void }} props
 */
const BedDetailsDrawer = ({
  bed,
  onClose,
  canManageBeds,
  canAdmit,
  pendingStatus,
  onChangeStatus,
  onAssign,
  onDischarge,
  onTransfer,
}) => {
  const Icon = BED_STATUS_ICON[bed.status];
  const statusActions = canManageBeds ? (BED_STATUS_ACTIONS[bed.status] ?? []) : [];
  const assignable = canAdmit && ASSIGNABLE_BED_STATUSES.includes(bed.status);
  const occupied = bed.status === BED_STATUS.OCCUPIED;
  const hasActions =
    statusActions.length > 0 || assignable || (canAdmit && occupied && bed.admission);

  return (
    <Drawer
      open
      onClose={onClose}
      title={`Bed ${bed.number}`}
      subtitle={`${bed.ward} · Room ${bed.room}`}
    >
      <div className={clsx(styles.drawerStatus, styles[bed.status])}>
        {Icon && <Icon size={20} aria-hidden="true" />}
        <div>
          <div className={clsx(styles.drawerStatusLabel, styles.tileNumber)}>
            {STATUS_META[bed.status]?.label}
          </div>
          <div className={styles.drawerStatusHint}>{STATUS_HINT[bed.status]}</div>
        </div>
      </div>

      <section className={styles.section} aria-label="Bed details">
        <h3 className={styles.sectionTitle}>Bed details</h3>
        <dl className="detail-list">
          <div>
            <dt>Department</dt>
            <dd>{bed.departmentName}</dd>
          </div>
          <div>
            <dt>Bed type</dt>
            <dd>{bed.type}</dd>
          </div>
          <div>
            <dt>Daily rate</dt>
            <dd>{formatCurrency(bed.dailyRate)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={bed.status} />
            </dd>
          </div>
          <div>
            <dt>Last cleaned</dt>
            <dd title={formatDateTime(bed.lastCleanedAt)}>
              {formatRelativeTime(bed.lastCleanedAt)}
            </dd>
          </div>
          {bed.statusNote && (
            <div>
              <dt>Note</dt>
              <dd>{bed.statusNote}</dd>
            </div>
          )}
        </dl>
      </section>

      {occupied && (
        <section className={styles.section} aria-label="Current patient">
          <h3 className={styles.sectionTitle}>Current patient</h3>
          <dl className="detail-list">
            <div>
              <dt>Patient</dt>
              <dd>
                {bed.patientName}
                <span className="text-muted"> · {bed.patientId}</span>
              </dd>
            </div>
            <div>
              <dt>Occupied since</dt>
              <dd>{formatDateTime(bed.occupiedSince)}</dd>
            </div>
            {bed.admission && (
              <>
                <div>
                  <dt>Attending doctor</dt>
                  <dd>{bed.admission.doctorName}</dd>
                </div>
                <div>
                  <dt>Admission</dt>
                  <dd>
                    <span className="mono">{bed.admission.id}</span>{' '}
                    <AdmissionTypeBadge type={bed.admission.admissionType} />
                  </dd>
                </div>
                <div className={styles.fullRow}>
                  <dt>Diagnosis</dt>
                  <dd>{bed.admission.diagnosis || bed.admission.reason || '—'}</dd>
                </div>
              </>
            )}
          </dl>
        </section>
      )}

      {hasActions && (
        <section className={styles.section} aria-label="Actions">
          <h3 className={styles.sectionTitle}>Actions</h3>
          <div className={styles.actions}>
            {assignable && (
              <Button icon={UserPlus} onClick={onAssign} disabled={Boolean(pendingStatus)}>
                Assign patient
              </Button>
            )}
            {canAdmit && occupied && bed.admission && (
              <>
                <Button variant="outline" icon={ArrowRightLeft} onClick={onTransfer}>
                  Transfer patient
                </Button>
                <Button variant="danger" icon={LogOut} onClick={onDischarge}>
                  Discharge &amp; release
                </Button>
              </>
            )}
            {statusActions.map((action) => (
              <Button
                key={action.status}
                variant="outline"
                icon={action.icon}
                loading={pendingStatus === action.status}
                disabled={Boolean(pendingStatus) && pendingStatus !== action.status}
                onClick={() => onChangeStatus(action.status)}
              >
                {action.label}
              </Button>
            ))}
          </div>
        </section>
      )}
    </Drawer>
  );
};

export default BedDetailsDrawer;
