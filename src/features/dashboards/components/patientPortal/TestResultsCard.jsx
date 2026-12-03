import { FlaskConical } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { formatDate } from '@/utils/formatDate';
import {
  formatReferenceRange,
  formatResultValue,
  getResultFlagMeta,
} from '../../utils/patientPortal';
import styles from './PatientPortal.module.css';

/**
 * Recent lab values against their reference range. Flags carry an icon and a word, not just colour.
 * @param {{ results: object[] }} props
 */
const TestResultsCard = ({ results = [] }) => (
  <Card title="Recent Test Results" subtitle="Latest resulted laboratory tests" padding="none">
    {results.length === 0 ? (
      <div className={styles.cardPad}>
        <EmptyState
          compact
          icon={FlaskConical}
          title="No recent results"
          description="Results appear here once your care team releases them."
        />
      </div>
    ) : (
      <div className={styles.tableScroll}>
        <table className={styles.resultsTable}>
          <caption className="sr-only">Recent test results</caption>
          <thead>
            <tr>
              <th scope="col">Test</th>
              <th scope="col">Result</th>
              <th scope="col">Reference</th>
              <th scope="col">Flag</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => {
              const flag = getResultFlagMeta(result.flag);
              const FlagIcon = flag.icon;
              return (
                <tr key={result.id}>
                  <th scope="row">
                    <span className={styles.strong}>{result.name}</span>
                    <span className={styles.muted}>
                      {result.testName} · {formatDate(result.date, 'dayMonth')}
                    </span>
                  </th>
                  <td className={styles.numeric}>{formatResultValue(result)}</td>
                  <td className={styles.muted}>{formatReferenceRange(result)}</td>
                  <td>
                    <Badge variant={flag.variant} size="sm">
                      <FlagIcon size={12} aria-hidden="true" />
                      {flag.label}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
  </Card>
);

export default TestResultsCard;
