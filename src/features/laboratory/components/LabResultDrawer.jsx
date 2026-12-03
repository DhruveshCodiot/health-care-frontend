import clsx from 'clsx';
import { TriangleAlert } from 'lucide-react';
import { Drawer, StatusBadge } from '@/components/common';
import { formatDateTime } from '@/utils/formatDate';
import { RESULT_FLAG } from '../laboratoryConstants';
import { formatRange } from '../laboratoryUtils';
import { PriorityBadge, ResultFlagBadge } from './LabBadges';
import styles from './Laboratory.module.css';

/** Reported result with values against reference ranges. */
const LabResultDrawer = ({ order, onClose }) => (
  <Drawer
    open
    onClose={onClose}
    size="lg"
    title={order.testName}
    subtitle={`${order.id} · ${order.patientName}`}
  >
    {order.isCritical && (
      <div className={styles.criticalBanner} role="alert">
        <TriangleAlert size={18} className={styles.criticalIcon} aria-hidden="true" />
        <span>
          <strong>Critical result.</strong>{' '}
          {order.resultNotes ?? 'Notify the requesting clinician immediately.'}
        </span>
      </div>
    )}

    <section className={styles.section} aria-label="Order details">
      <dl className="detail-list">
        <div>
          <dt>Patient</dt>
          <dd>
            {order.patientName}
            <span className="text-muted"> · {order.patientId}</span>
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusBadge status={order.status} />
          </dd>
        </div>
        <div>
          <dt>Requested by</dt>
          <dd>{order.doctorName}</dd>
        </div>
        <div>
          <dt>Priority</dt>
          <dd>
            <PriorityBadge priority={order.priority} />
          </dd>
        </div>
        <div>
          <dt>Ordered</dt>
          <dd>{formatDateTime(order.orderedAt)}</dd>
        </div>
        <div>
          <dt>Reported</dt>
          <dd>
            {formatDateTime(order.completedAt)}
            {order.reportedBy && <span className="text-muted"> · {order.reportedBy}</span>}
          </dd>
        </div>
      </dl>
    </section>

    <section className={styles.section} aria-label="Results">
      <h3 className={styles.sectionTitle}>Results</h3>
      <div className={styles.scroll}>
        <table className={styles.resultsTable}>
          <caption className="sr-only">Result values for {order.testName}</caption>
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col" className={styles.numeric}>
                Value
              </th>
              <th scope="col">Reference range</th>
              <th scope="col">Flag</th>
            </tr>
          </thead>
          <tbody>
            {(order.results ?? []).map((result) => (
              <tr key={result.key}>
                <th scope="row">{result.name}</th>
                <td
                  className={clsx(
                    styles.numeric,
                    result.flag !== RESULT_FLAG.NORMAL && styles.abnormalValue,
                  )}
                >
                  {result.value} {result.unit}
                </td>
                <td>{formatRange(result.low, result.high, result.unit)}</td>
                <td>
                  <ResultFlagBadge flag={result.flag} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {order.resultNotes && !order.isCritical && <p className="text-muted">{order.resultNotes}</p>}
    </section>
  </Drawer>
);

export default LabResultDrawer;
