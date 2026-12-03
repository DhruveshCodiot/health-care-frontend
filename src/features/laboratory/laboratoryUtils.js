import { RESULT_FLAG } from './laboratoryConstants';

const isBlank = (value) =>
  value === '' || value === null || value === undefined || Number.isNaN(Number(value));

/** Mirror of the server's classification so the result form can preview flags while typing. */
export const flagValue = (parameter, value) => {
  if (isBlank(value)) return null;
  const number = Number(value);
  if (
    parameter.criticalLow !== null &&
    parameter.criticalLow !== undefined &&
    number <= parameter.criticalLow
  ) {
    return RESULT_FLAG.CRITICAL;
  }
  if (
    parameter.criticalHigh !== null &&
    parameter.criticalHigh !== undefined &&
    number >= parameter.criticalHigh
  ) {
    return RESULT_FLAG.CRITICAL;
  }
  if (number < parameter.low) return RESULT_FLAG.LOW;
  if (number > parameter.high) return RESULT_FLAG.HIGH;
  return RESULT_FLAG.NORMAL;
};

export const formatRange = (low, high, unit) => `${low} – ${high}${unit ? ` ${unit}` : ''}`;

export const formatTurnaround = (hours) => {
  if (hours === null || hours === undefined) return '—';
  if (hours < 24) return `${hours} h`;
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

/** One-line findings summary for the results list. */
export const summarizeResults = (results = []) => {
  const critical = results.filter((result) => result.flag === RESULT_FLAG.CRITICAL).length;
  const abnormal = results.filter((result) =>
    [RESULT_FLAG.LOW, RESULT_FLAG.HIGH].includes(result.flag),
  ).length;
  if (critical)
    return {
      flag: RESULT_FLAG.CRITICAL,
      text: `${critical} critical${abnormal ? `, ${abnormal} abnormal` : ''}`,
    };
  if (abnormal) return { flag: RESULT_FLAG.HIGH, text: `${abnormal} abnormal` };
  return { flag: RESULT_FLAG.NORMAL, text: 'All within range' };
};

export const resultFormValues = (parameters = []) => ({
  ...Object.fromEntries(parameters.map((parameter) => [parameter.key, ''])),
  critical: false,
  notes: '',
});

export const buildResultPayload = (parameters, values) => ({
  values: Object.fromEntries(
    parameters.map((parameter) => [parameter.key, Number(values[parameter.key])]),
  ),
  critical: Boolean(values.critical),
  notes: values.notes.trim() || null,
});

export const buildLabOrderPayload = (values) => ({
  patientId: values.patientId,
  doctorId: values.doctorId,
  testId: values.testId,
  priority: values.priority,
  notes: values.notes.trim() || null,
});
