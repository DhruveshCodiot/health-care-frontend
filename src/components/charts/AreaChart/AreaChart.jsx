import { memo, useId, useMemo } from 'react';
import {
  Area,
  AreaChart as ReAreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { axisProps, useChartTheme, withSeriesColors } from '../chartTheme';
import { ChartDataTable, ChartLegend, ChartTooltip } from '../ChartParts';
import styles from '../Chart.module.css';

/**
 * Responsive area chart (soft gradient fill, 2px stroke, crosshair tooltip).
 * Same props as LineChart plus `stacked`.
 */
const AreaChart = ({
  data,
  xKey,
  series,
  height = 300,
  stacked = false,
  valueFormatter,
  xFormatter,
  ariaLabel,
}) => {
  const theme = useChartTheme();
  const gradientPrefix = useId().replace(/:/g, '');
  const coloredSeries = useMemo(
    () => withSeriesColors(series, theme.series),
    [series, theme.series],
  );

  return (
    <figure className={styles.chart} aria-label={ariaLabel}>
      {coloredSeries.length > 1 && <ChartLegend items={coloredSeries} />}
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ReAreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <defs>
              {coloredSeries.map((item) => (
                <linearGradient
                  key={item.key}
                  id={`${gradientPrefix}-${item.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={item.color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={item.color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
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
              <Area
                key={item.key}
                type="monotone"
                dataKey={item.key}
                name={item.label}
                stackId={stacked ? 'stack' : undefined}
                stroke={item.color}
                strokeWidth={2}
                fill={`url(#${gradientPrefix}-${item.key})`}
                activeDot={{ r: 5, stroke: theme.surface, strokeWidth: 2 }}
              />
            ))}
          </ReAreaChart>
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

export default memo(AreaChart);
