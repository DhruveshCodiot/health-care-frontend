import styles from './Chart.module.css';

/** Tooltip body: values in text ink, colour swatch carries identity. */
export const ChartTooltip = ({
  active,
  payload,
  label,
  labelFormatter,
  valueFormatter = (v) => v,
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      {label !== undefined && (
        <p className={styles.tooltipLabel}>{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      <ul>
        {payload.map((entry) => (
          <li key={entry.dataKey ?? entry.name} className={styles.tooltipRow}>
            <span
              className={styles.swatch}
              style={{ background: entry.color ?? entry.payload?.fill }}
              aria-hidden="true"
            />
            <span className={styles.tooltipName}>{entry.name}</span>
            <span className={styles.tooltipValue}>{valueFormatter(entry.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Legend rendered as HTML (always present for >= 2 series so identity is never colour-alone). */
export const ChartLegend = ({ items }) => (
  <ul className={styles.legend}>
    {items.map((item) => (
      <li key={item.key ?? item.label} className={styles.legendItem}>
        <span className={styles.swatch} style={{ background: item.color }} aria-hidden="true" />
        {item.label}
      </li>
    ))}
  </ul>
);

/** Screen-reader table view of the plotted data. */
export const ChartDataTable = ({
  caption,
  xKey,
  xLabel = 'Label',
  series,
  data,
  xFormatter,
  valueFormatter = (v) => v,
}) => (
  <table className="sr-only">
    <caption>{caption}</caption>
    <thead>
      <tr>
        <th scope="col">{xLabel}</th>
        {series.map((item) => (
          <th key={item.key} scope="col">
            {item.label}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {data.map((row) => (
        <tr key={row[xKey]}>
          <th scope="row">{xFormatter ? xFormatter(row[xKey]) : row[xKey]}</th>
          {series.map((item) => (
            <td key={item.key}>{valueFormatter(row[item.key])}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
