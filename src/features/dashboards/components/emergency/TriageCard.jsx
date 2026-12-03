import { useMemo } from 'react';
import clsx from 'clsx';
import Card from '@/components/common/Card';
import { toTriageRows } from '../../utils/emergency';
import EsiBadge from './EsiBadge';
import styles from './Emergency.module.css';

/** Current department case mix by ESI level, highest acuity first. */
const TriageCard = ({ triage }) => {
  const { total, rows } = useMemo(() => toTriageRows(triage), [triage]);

  return (
    <Card title="Triage Mix" subtitle={`${total} patients in the department by ESI level`}>
      <div className={styles.segments} aria-hidden="true">
        {rows
          .filter((row) => row.count > 0)
          .map((row) => (
            <span
              key={row.level}
              className={clsx(styles.segment, styles[`fill-${row.tone}`])}
              style={{ flexGrow: row.count }}
            />
          ))}
      </div>
      <ul className={styles.triageList} aria-label="Patients by triage level">
        {rows.map((row) => (
          <li key={row.level} className={styles.triageRow}>
            <EsiBadge level={row.level} />
            <span className={styles.triageName}>
              {row.name}
              <span className={styles.triageTarget}>Seen {row.target}</span>
            </span>
            <span className={styles.triageCount}>
              {row.count}
              <span className={styles.triageShare}>{row.share}%</span>
            </span>
            <span className={styles.meter} aria-hidden="true">
              <span
                className={clsx(styles.meterFill, styles[`fill-${row.tone}`])}
                style={{ width: `${row.share}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export default TriageCard;
