import { memo, useMemo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useChartTheme } from '../chartTheme';
import { ChartTooltip } from '../ChartParts';
import styles from '../Chart.module.css';

/**
 * Donut with centre total and a value legend (which doubles as the table view).
 * Keep to a handful of slices; fold the long tail into "Other".
 *
 * @param {{ data: Array<{ name: string, value: number, color?: string }>, size?: number, centerLabel?: string,
 *   centerValue?: import('react').ReactNode, valueFormatter?: (v: number) => string, ariaLabel: string, showLegend?: boolean }} props
 */
const DonutChart = ({
  data,
  size = 200,
  centerLabel,
  centerValue,
  valueFormatter = (v) => v,
  ariaLabel,
  showLegend = true,
}) => {
  const theme = useChartTheme();
  const total = useMemo(
    () => data.reduce((sum, item) => sum + (Number(item.value) || 0), 0),
    [data],
  );
  const slices = useMemo(
    () =>
      data.map((item, index) => ({
        ...item,
        color: item.color ?? theme.series[index % theme.series.length],
      })),
    [data, theme.series],
  );

  return (
    <figure className={styles.donutWrap} aria-label={ariaLabel}>
      <div className={styles.donutPlot} style={{ width: size, height: size }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={slices.length > 1 ? 1 : 0}
              stroke={theme.surface}
              strokeWidth={2}
              cornerRadius={3}
              isAnimationActive
            >
              {slices.map((slice) => (
                <Cell key={slice.name} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip valueFormatter={valueFormatter} />} />
          </PieChart>
        </ResponsiveContainer>
        {(centerValue !== undefined || centerLabel) && (
          <div className={styles.donutCenter}>
            <span className={styles.donutValue}>{centerValue ?? valueFormatter(total)}</span>
            {centerLabel && <span className={styles.donutLabel}>{centerLabel}</span>}
          </div>
        )}
      </div>
      {showLegend && (
        <ul className={styles.donutLegend}>
          {slices.map((slice) => (
            <li key={slice.name} className={styles.donutLegendRow}>
              <span
                className={styles.swatch}
                style={{ background: slice.color }}
                aria-hidden="true"
              />
              <span className={styles.donutLegendName}>{slice.name}</span>
              <span className={styles.donutLegendValue}>{valueFormatter(slice.value)}</span>
              <span className={styles.donutLegendPercent}>
                {total ? `${Math.round((slice.value / total) * 100)}%` : '0%'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
};

export default memo(DonutChart);
