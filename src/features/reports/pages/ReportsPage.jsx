import { useCallback } from 'react';
import { Card, ErrorState } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { useToast } from '@/hooks/useToast';
import { exportToCsv } from '@/utils/helpers';
import { REPORT_MESSAGES } from '../reportConstants';
import { useReport, useReportSelection } from '../reportHooks';
import { getReportMeta, reportFileName, toCsvColumns } from '../reportUtils';
import ReportCatalog from '../components/ReportCatalog';
import ReportToolbar from '../components/ReportToolbar';
import ReportViewer, { ReportViewerSkeleton } from '../components/ReportViewer';

const ReportsPage = () => {
  const toast = useToast();
  const selection = useReportSelection();
  const { type, from, to, preset, rangeError, setType, setRange, setPreset } = selection;
  const { report, loading, refreshing, error, reload } = useReport({
    type,
    from,
    to,
    enabled: !rangeError,
  });
  const meta = getReportMeta(type);

  const handleExport = useCallback(() => {
    if (!report?.table) return;
    exportToCsv(reportFileName(report), report.table.rows, toCsvColumns(report.table.columns));
    toast.success(REPORT_MESSAGES.EXPORTED, `${meta.title} · ${report.from} to ${report.to}`);
  }, [report, meta, toast]);

  const renderBody = () => {
    if (rangeError) return null;
    if (error && !report) {
      return (
        <ErrorState title="Unable to generate report" message={error.message} onRetry={reload} />
      );
    }
    if (!report) return <ReportViewerSkeleton />;
    return <ReportViewer report={report} refreshing={refreshing} />;
  };

  return (
    <PageContainer
      title="Reports"
      subtitle="Operational, clinical and financial reports for any date range."
    >
      <ReportCatalog activeType={type} onSelect={setType} />

      <Card title={meta.title} subtitle={meta.description}>
        <ReportToolbar
          from={from}
          to={to}
          preset={preset}
          rangeError={rangeError}
          onPresetChange={setPreset}
          onRangeChange={setRange}
          onExport={handleExport}
          onRefresh={reload}
          exportDisabled={!report?.table?.rows?.length || loading}
          loading={loading}
        />
      </Card>

      {renderBody()}
    </PageContainer>
  );
};

export default ReportsPage;
