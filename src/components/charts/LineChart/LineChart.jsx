import { memo, useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart as ReLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { axisProps, useChartTheme, withSeriesColors } from '../chartTheme';
import { ChartDataTable, ChartLegend, ChartTooltip } from '../ChartParts';
import styles from '../Chart.module.css';

/**
 * Responsive multi-series line chart with crosshair tooltip.
 * @param {{ data: object[], xKey: string, series: Array<{ key: string, label: string, color?: string, dashed?: boolean }>, height?: number,
 *   valueFormatter?: (v: number) => string, xFormatter?: (v: any) => string, ariaLabel: string }} props
 */
const LineChart = ({ data, xKey, series, height = 300, valueFormatter, xFormatter, ariaLabel }) => {
  const theme = useChartTheme();
  const coloredSeries = useMemo(
    () => withSeriesColors(series, theme.series),
    [series, theme.series],
  );

  return (
    <figure className={styles.chart} aria-label={ariaLabel}>
      {coloredSeries.length > 1 && <ChartLegend items={coloredSeries} />}
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ReLineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey={xKey}
              tickFormatter={xFormatter}
              minTickGap={16}
              {...axisProps(theme)}
            />
            <YAxis
              tickFormatter={valueFormatter}
              allowDecimals={false}
              width={56}
              {...axisProps(theme)}
            />
            <Tooltip
              cursor={{ stroke: theme.grid, strokeWidth: 1 }}
              content={<ChartTooltip labelFormatter={xFormatter} valueFormatter={valueFormatter} />}
            />
            {coloredSeries.map((item) => (
              <Line
                key={item.key}
                type="monotone"
                dataKey={item.key}
                name={item.label}
                stroke={item.color}
                strokeWidth={2}
                strokeDasharray={item.dashed ? '6 4' : undefined}
                dot={false}
                activeDot={{ r: 5, stroke: theme.surface, strokeWidth: 2 }}
              />
            ))}
          </ReLineChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption={ariaLabel}
        xKey={xKey}
        series={coloredSeries}
        data={data}
        xFormatter={xFormatter}
        valueFormatter={valueFormatter}
      />
    </figure>
  );
};

export default memo(LineChart);
