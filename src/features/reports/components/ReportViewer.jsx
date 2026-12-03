import { useMemo } from 'react';
import clsx from 'clsx';
import { FileSpreadsheet } from 'lucide-react';
import { DataTable, SkeletonCard, StatCard } from '@/components/common';
import { formatDateTime } from '@/utils/formatDate';
import { formatReportValue } from '../reportUtils';
import ReportChart from './ReportChart';
import styles from './Reports.module.css';

const toTableColumns = (columns = []) =>
  columns.map((column, index) => ({
    key: column.key,
    header: column.label,
    sortable: true,
    align: column.align,
    primary: index === 0,
    accessor: (row) => row[column.key],
    render: (row) => formatReportValue(row[column.key], column.format),
  }));

export const ReportViewerSkeleton = () => (
  <div className="stack" aria-busy="true" aria-label="Generating report">
    <div className="grid grid-4">
      {Array.from({ length: 4 }, (_, index) => (
        <SkeletonCard key={index} lines={2} />
      ))}
    </div>
    <div className={styles.charts}>
      <SkeletonCard lines={8} height={320} />
      <SkeletonCard lines={8} height={320} />
    </div>
    <SkeletonCard lines={6} />
  </div>
);

/** Summary tiles, charts and the detail table for a generated report. */
const ReportViewer = ({ report, refreshing }) => {
  const columns = useMemo(() => toTableColumns(report.table?.columns), [report.table]);
  const charts = report.charts ?? [];

  return (
    <div className="stack" aria-busy={refreshing || undefined}>
      <p className={styles.generated}>Generated {formatDateTime(report.generatedAt)}</p>

      <section className="grid grid-4" aria-label="Report summary">
        {report.summary.map((item) => (
          <StatCard
            key={item.key}
            title={item.label}
            value={
              item.format === 'text' ? (
                <span className={styles.textValue}>{item.value}</span>
              ) : (
                formatReportValue(item.value, item.format)
              )
            }
          />
        ))}
      </section>

      {charts.length > 0 && (
        <section
          className={clsx(styles.charts, charts.length === 1 && styles.chartsSingle)}
          aria-label="Report charts"
        >
          {charts.map((chart) => (
            <ReportChart key={chart.key} chart={chart} granularity={report.granularity} />
          ))}
        </section>
      )}

      {report.table && (
        <DataTable
          clientSide
          title={report.table.title}
          caption={report.table.title}
          columns={columns}
          data={report.table.rows}
          rowKey={(row) => row[report.table.columns[0].key]}
          emptyState={{
            icon: FileSpreadsheet,
            title: 'No rows for this period',
            description: 'Try a different date range.',
          }}
        />
      )}
    </div>
  );
};

export default ReportViewer;
