import { useMemo } from 'react';
import { Card, ProgressBar, StatusBadge } from '@/components/common';
import { formatNumber, formatPercent } from '@/utils/formatCurrency';
import {
  buildClaimStages,
  formatMoney,
  formatMoneyCompact,
  getDenialVariant,
} from '../../utils/finance';
import styles from './Finance.module.css';

/** Insurance claims submitted in the range, by stage, with the denial rate. */
const ClaimsPipelineCard = ({ claims }) => {
  const stages = useMemo(() => buildClaimStages(claims), [claims]);

  return (
    <Card
      title="Insurance Claims"
      subtitle={`${formatNumber(claims.total)} claims · ${formatMoneyCompact(claims.totalAmount)} claimed`}
    >
      <ul className={styles.stages} aria-label="Claims by stage">
        {stages.map((stage) => (
          <li key={stage.status} className={styles.stage}>
            <span className={styles.stageHeader}>
              <StatusBadge status={stage.status} size="sm" />
              <span className={styles.stageShare}>{stage.share}%</span>
            </span>
            <span className={styles.stageCount}>{formatNumber(stage.count)}</span>
            <span className={styles.stageAmount}>{formatMoney(stage.amount)}</span>
          </li>
        ))}
      </ul>
      <div className={styles.denial}>
        <ProgressBar
          value={claims.denialRate}
          max={100}
          variant={getDenialVariant(claims.denialRate)}
          label={`Denial rate ${formatPercent(claims.denialRate)}`}
        />
        <p className={styles.note}>
          Rejected share of decided claims · {formatMoneyCompact(claims.approvedAmount)} approved
          for payment
        </p>
      </div>
    </Card>
  );
};

export default ClaimsPipelineCard;
