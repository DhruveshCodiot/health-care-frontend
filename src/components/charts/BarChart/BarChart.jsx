import { memo, useMemo } from 'react';
import {
  Bar,
  BarChart as ReBarChart,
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
 * Responsive bar chart. `layout="vertical"` draws horizontal bars (good for long category names).
 * Bars have 4px rounded data-ends and a surface-coloured gap between stacked segments.
 */
const BarChart = ({
  data,
  xKey,
  series,
  height = 300,
  layout = 'horizontal',
  stacked = false,
  valueFormatter,
  xFormatter,
  ariaLabel,
  barSize,
}) => {
  const theme = useChartTheme();
  const coloredSeries = useMemo(
    () => withSeriesColors(series, theme.series),
    [series, theme.series],
  );
  const vertical = layout === 'vertical';
  const lastKey = coloredSeries[coloredSeries.length - 1]?.key;
  const radiusFor = (key) => {
    if (stacked && key !== lastKey) return 0;
    return vertical ? [0, 4, 4, 0] : [4, 4, 0, 0];
  };

  return (
    <figure className={styles.chart} aria-label={ariaLabel}>
      {coloredSeries.length > 1 && <ChartLegend items={coloredSeries} />}
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ReBarChart
            data={data}
            layout={vertical ? 'vertical' : 'horizontal'}
            margin={{ top: 8, right: 8, bottom: 0, left: vertical ? 8 : -12 }}
            barGap={2}
          >
            <CartesianGrid horizontal={!vertical} vertical={vertical} strokeDasharray="3 3" />
            {vertical ? (
              <>
                <XAxis type="number" tickFormatter={valueFormatter} {...axisProps(theme)} />
                <YAxis
                  type="category"
                  dataKey={xKey}
                  tickFormatter={xFormatter}
                  width={96}
                  {...axisProps(theme)}
                />
              </>
            ) : (
              <>
                <XAxis
                  dataKey={xKey}
                  tickFormatter={xFormatter}
                  minTickGap={8}
                  {...axisProps(theme)}
                />
                <YAxis
                  tickFormatter={valueFormatter}
                  allowDecimals={false}
                  width={56}
                  {...axisProps(theme)}
                />
              </>
            )}
            <Tooltip
              cursor={{ fill: theme.grid, opacity: 0.4 }}
              content={<ChartTooltip labelFormatter={xFormatter} valueFormatter={valueFormatter} />}
            />
            {coloredSeries.map((item) => (
              <Bar
                key={item.key}
                dataKey={item.key}
                name={item.label}
                fill={item.color}
                stackId={stacked ? 'stack' : undefined}
                radius={radiusFor(item.key)}
                stroke={stacked ? theme.surface : undefined}
                strokeWidth={stacked ? 2 : 0}
                maxBarSize={barSize ?? 28}
              />
            ))}
          </ReBarChart>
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

export default memo(BarChart);
