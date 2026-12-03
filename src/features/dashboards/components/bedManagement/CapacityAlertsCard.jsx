import { useMemo } from 'react';
import { ShieldCheck, TriangleAlert } from 'lucide-react';
import { Badge, Card, ProgressBar } from '@/components/common';
import { formatNumber } from '@/utils/formatCurrency';
import ListRows from '../ListRows';
import {
  buildAlertDescription,
  formatOccupancy,
  formatOccupancyPrecise,
  getAlertSeverityMeta,
  getBusiestWards,
} from '../../utils/bedManagement';
import styles from './BedManagement.module.css';

const buildAlertRows = (alerts) =>
  alerts.map((alert) => {
    const meta = getAlertSeverityMeta(alert.severity);
    return {
      id: alert.wardKey,
      title: alert.ward,
      subtitle: buildAlertDescription(alert),
      icon: TriangleAlert,
      tone: meta.tone,
      trailing: (
        <span className={styles.alertTrailing}>
          <span className={styles.alertRate}>{formatOccupancyPrecise(alert.occupancyRate)}</span>
          <Badge variant={meta.variant} size="sm">
            {meta.label}
          </Badge>
        </span>
      ),
    };
  });

/** Wards at or above the alert threshold, plus every ward's occupancy meter. */
const CapacityAlertsCard = ({ alerts = [], wards = [], threshold }) => {
  const rows = useMemo(() => buildAlertRows(alerts), [alerts]);
  const ranked = useMemo(() => getBusiestWards(wards, wards.length), [wards]);

  return (
    <Card
      title="Capacity Alerts"
      subtitle={`Wards at or above ${formatOccupancy(threshold)} occupancy`}
    >
      <ListRows
        items={rows}
        label="Capacity alerts"
        empty={{
          icon: ShieldCheck,
          title: `All wards below ${formatOccupancy(threshold)}`,
          description: 'No ward is at critical capacity right now.',
        }}
      />
      <h3 className={styles.sectionTitle}>Ward occupancy</h3>
      <ul className={styles.wardList} aria-label="Occupancy by ward">
        {ranked.map((ward) => (
          <li key={ward.key}>
            <ProgressBar
              value={ward.occupied}
              max={ward.total}
              variant="auto"
              size="sm"
              label={ward.name}
              showValue
            />
            <span className={styles.wardMeta}>
              {formatNumber(ward.occupied)}/{formatNumber(ward.total)} occupied ·{' '}
              {formatNumber(ward.available)} available
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export default CapacityAlertsCard;
