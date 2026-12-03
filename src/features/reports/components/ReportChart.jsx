import { useMemo } from 'react';
import { Card, EmptyState } from '@/components/common';
import { AreaChart, BarChart, DonutChart } from '@/components/charts';
import { chartDateFormatter, chartValueFormatter, formatReportValue } from '../reportUtils';

const CHART_HEIGHT = 280;

const hasValues = (chart) =>
  chart.kind === 'donut'
    ? chart.data.some((slice) => slice.value > 0)
    : chart.data.some((row) => chart.series.some((series) => Number(row[series.key]) > 0));

/**
 * Renders one chart from the report definition:
 * `{ kind: 'area'|'bar'|'barVertical'|'donut', title, xKey, series, data, format, stacked? }`.
 */
const ReportChart = ({ chart, granularity }) => {
  const valueFormatter = useMemo(() => chartValueFormatter(chart.format), [chart.format]);
  const dateFormatter = useMemo(() => chartDateFormatter(granularity), [granularity]);
  const total = useMemo(
    () => (chart.kind === 'donut' ? chart.data.reduce((sum, slice) => sum + slice.value, 0) : 0),
    [chart],
  );

  const renderChart = () => {
    switch (chart.kind) {
      case 'donut':
        return (
          <DonutChart
            data={chart.data}
            centerLabel="Total"
            centerValue={formatReportValue(total, chart.format, { compact: true })}
            valueFormatter={valueFormatter}
            ariaLabel={chart.title}
          />
        );
      case 'barVertical':
        return (
          <BarChart
            data={chart.data}
            xKey={chart.xKey}
            series={chart.series}
            layout="vertical"
            height={Math.max(CHART_HEIGHT, chart.data.length * 34)}
            valueFormatter={valueFormatter}
            ariaLabel={chart.title}
          />
        );
      case 'bar':
        return (
          <BarChart
            data={chart.data}
            xKey={chart.xKey}
            series={chart.series}
            stacked={chart.stacked}
            height={CHART_HEIGHT}
            valueFormatter={valueFormatter}
            xFormatter={dateFormatter}
            ariaLabel={chart.title}
          />
        );
      default:
        return (
          <AreaChart
            data={chart.data}
            xKey={chart.xKey}
            series={chart.series}
            height={CHART_HEIGHT}
            valueFormatter={valueFormatter}
            xFormatter={dateFormatter}
            ariaLabel={chart.title}
          />
        );
    }
  };

  return (
    <Card title={chart.title}>
      {hasValues(chart) ? (
        renderChart()
      ) : (
        <EmptyState
          compact
          title="No data for this period"
          description="Try a different date range."
        />
      )}
    </Card>
  );
};

export default ReportChart;
