import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, CircleAlert, Minus, ShieldCheck, TriangleAlert } from 'lucide-react';
import Badge from '@/components/common/Badge';
import Card from '@/components/common/Card';
import DataTable from '@/components/common/DataTable';
import { getNews2Meta, toEarlyWarningRows } from '../../utils/clinical';
import styles from './Clinical.module.css';

const TREND_ICONS = { up: ArrowUp, down: ArrowDown, same: Minus };
const LEVEL_TEXT = { abnormal: 'abnormal', critical: 'critical' };

/** NEWS2 aggregate score badge (number + risk label) with the movement since last obs. */
export const News2Badge = ({ score, risk, trend }) => {
  const meta = getNews2Meta(risk);
  const TrendIcon = trend ? TREND_ICONS[trend.direction] : null;
  return (
    <span className={styles.news}>
      <Badge variant={meta.variant} dot>
        {score} · {meta.label}
      </Badge>
      {TrendIcon && (
        <span
          className={clsx(styles.trend, styles[`trend-${trend.direction}`])}
          title={trend.label}
        >
          <TrendIcon size={14} aria-hidden="true" />
          <span className="sr-only">{trend.label}</span>
        </span>
      )}
    </span>
  );
};

/** One vital sign; out-of-range values get colour + icon + screen-reader text. */
const VitalCell = ({ value, unit, level }) => {
  const Icon = level === 'critical' ? CircleAlert : level === 'abnormal' ? TriangleAlert : null;
  return (
    <span className={clsx(styles.vital, styles[level])}>
      {Icon && <Icon size={13} aria-hidden="true" />}
      <span className={styles.vitalValue}>{value}</span>
      <span className={styles.vitalUnit}>{unit}</span>
      {LEVEL_TEXT[level] && <span className="sr-only">({LEVEL_TEXT[level]})</span>}
    </span>
  );
};

const vitalColumn = (key, header) => ({
  key,
  header,
  accessor: (row) => row.cells[key].value,
  render: (row) => <VitalCell {...row.cells[key]} />,
});

const COLUMNS = [
  {
    key: 'patientName',
    header: 'Patient',
    primary: true,
    render: (row) => (
      <span className={styles.patientCell}>
        <Link to={row.to} className={styles.patientLink}>
          {row.patientName}
        </Link>
        <span className={styles.muted}>
          {row.demographics} · {row.location}
        </span>
      </span>
    ),
  },
  {
    key: 'score',
    header: 'NEWS2',
    render: (row) => <News2Badge score={row.score} risk={row.risk} trend={row.trend} />,
  },
  vitalColumn('heartRate', 'HR'),
  vitalColumn('bloodPressure', 'BP'),
  vitalColumn('spo2', 'SpO₂'),
  vitalColumn('temperature', 'Temp'),
  vitalColumn('respiratoryRate', 'RR'),
  { key: 'observed', header: 'Last obs', hideOnMobile: true },
];

/** Deteriorating patients ranked by NEWS2 with their latest observations. */
const EarlyWarningCard = ({ rows }) => {
  const data = useMemo(() => toEarlyWarningRows(rows), [rows]);
  const high = data.filter((row) => row.risk === 'high').length;

  return (
    <Card
      title="Early Warning - Deteriorating Patients"
      subtitle="Inpatients ranked by NEWS2 aggregate score"
      actions={high > 0 && <Badge variant="danger">{high} need urgent review</Badge>}
      padding="none"
    >
      <DataTable
        columns={COLUMNS}
        data={data}
        caption="Patients with an elevated NEWS2 score"
        emptyState={{
          icon: ShieldCheck,
          title: 'No deteriorating patients',
          description: 'Every inpatient currently scores 0 on NEWS2.',
        }}
      />
      <p className={styles.legend}>
        <span className={clsx(styles.legendItem, styles.abnormal)}>
          <TriangleAlert size={13} aria-hidden="true" /> Outside normal range
        </span>
        <span className={clsx(styles.legendItem, styles.critical)}>
          <CircleAlert size={13} aria-hidden="true" /> Scores 3 points (red flag)
        </span>
        <span className={styles.legendItem}>NEWS2: 0–4 low · 5–6 medium · 7+ high</span>
      </p>
    </Card>
  );
};

export default EarlyWarningCard;
