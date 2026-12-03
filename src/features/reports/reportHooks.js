import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { DEFAULT_RANGE_PRESET, DEFAULT_REPORT_TYPE, REPORT_PARAMS } from './reportConstants';
import { reportService } from './reportService';
import { getReportMeta, presetToRange, rangeToPreset, validateRange } from './reportUtils';

/**
 * Report selection (type + date range) kept in the URL so a report view can be bookmarked or shared.
 * Invalid / missing params fall back to defaults.
 */
export const useReportSelection = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const selection = useMemo(() => {
    const typeParam = searchParams.get(REPORT_PARAMS.TYPE);
    const type = getReportMeta(typeParam) ? typeParam : DEFAULT_REPORT_TYPE;
    const defaults = presetToRange(DEFAULT_RANGE_PRESET);
    const from = searchParams.get(REPORT_PARAMS.FROM) || defaults.from;
    const to = searchParams.get(REPORT_PARAMS.TO) || defaults.to;
    return { type, from, to };
  }, [searchParams]);

  const update = useCallback(
    (patch) => {
      const next = { ...selection, ...patch };
      setSearchParams(
        {
          [REPORT_PARAMS.TYPE]: next.type,
          [REPORT_PARAMS.FROM]: next.from,
          [REPORT_PARAMS.TO]: next.to,
        },
        { replace: true },
      );
    },
    [selection, setSearchParams],
  );

  const setType = useCallback((type) => update({ type }), [update]);
  const setRange = useCallback((range) => update(range), [update]);
  const setPreset = useCallback((preset) => update(presetToRange(preset)), [update]);

  return {
    ...selection,
    preset: rangeToPreset(selection),
    rangeError: validateRange(selection),
    setType,
    setRange,
    setPreset,
  };
};

/** Fetches a report whenever the selection changes (skipped while the range is invalid). */
export const useReport = ({ type, from, to, enabled = true }) => {
  const params = useMemo(() => ({ type, from, to }), [type, from, to]);
  const { data, loading, error, execute } = useApi(reportService.getReport, {
    immediate: enabled,
    params,
  });
  const reload = useCallback(() => execute(params).catch(() => {}), [execute, params]);
  const isCurrent = data?.type === type;

  return {
    report: isCurrent ? data : null,
    loading,
    refreshing: loading && isCurrent,
    error,
    reload,
  };
};
