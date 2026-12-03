import { Download, RefreshCw } from 'lucide-react';
import { Button, DatePicker, Select } from '@/components/common';
import { toInputDate } from '@/utils/formatDate';
import { CUSTOM_RANGE, RANGE_PRESETS } from '../reportConstants';
import styles from './Reports.module.css';

const PRESET_OPTIONS = [
  ...RANGE_PRESETS.map(({ value, label }) => ({ value, label })),
  { value: CUSTOM_RANGE, label: 'Custom range' },
];

/** Date range controls + export for the report viewer. */
const ReportToolbar = ({
  from,
  to,
  preset,
  rangeError,
  onPresetChange,
  onRangeChange,
  onExport,
  onRefresh,
  exportDisabled,
  loading,
}) => {
  const today = toInputDate(new Date());
  return (
    <div className={styles.toolbar} role="group" aria-label="Report date range">
      <Select
        label="Quick range"
        options={PRESET_OPTIONS}
        value={preset}
        onChange={(event) =>
          event.target.value !== CUSTOM_RANGE && onPresetChange(event.target.value)
        }
        containerClassName={styles.field}
      />
      <DatePicker
        label="From"
        value={from}
        max={to || today}
        error={rangeError ?? undefined}
        onChange={(event) => onRangeChange({ from: event.target.value, to })}
        containerClassName={styles.field}
      />
      <DatePicker
        label="To"
        value={to}
        min={from}
        max={today}
        onChange={(event) => onRangeChange({ from, to: event.target.value })}
        containerClassName={styles.field}
      />
      <div className={styles.toolbarActions}>
        <Button
          variant="ghost"
          iconOnly
          icon={RefreshCw}
          aria-label="Regenerate report"
          onClick={onRefresh}
          disabled={loading || Boolean(rangeError)}
        />
        <Button variant="outline" icon={Download} onClick={onExport} disabled={exportDisabled}>
          Export CSV
        </Button>
      </div>
    </div>
  );
};

export default ReportToolbar;
