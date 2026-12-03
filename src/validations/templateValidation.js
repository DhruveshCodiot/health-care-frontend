import * as Yup from 'yup';
import { TEMPLATE_LIMITS } from '@/features/templates/templateConstants';
import { isDxFamily, parseDxFamilies, TEMPLATE_CODE } from '@/features/templates/templateHelpers';
import { requiredString } from './commonValidation';

const filled = (value) => String(value ?? '').trim() !== '';

const nameRule = () =>
  requiredString('Template name', 120).min(3, 'Template name must be at least 3 characters');

const codeRule = () =>
  Yup.string()
    .trim()
    .required('Id is required')
    .max(60, 'Id must be at most 60 characters')
    .matches(TEMPLATE_CODE, 'Use lower-case words joined by dots, e.g. tpl.ankle.achilles');

/** Whole number in a range, typed into a text input. */
const wholeNumber = (label, min, max) =>
  Yup.number()
    .transform((value, original) => (filled(original) ? value : undefined))
    .typeError(`${label} must be a number`)
    .integer(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

/** A draft only needs to be findable again: a name and an id. */
export const templateDraftSchema = Yup.object({ name: nameRule(), code: codeRule() });

/** Everything a template needs before it can be published. */
export const templateSchema = Yup.object({
  name: nameRule(),
  code: codeRule(),
  description: Yup.string().trim().max(160, 'Note must be at most 160 characters'),
  dxFamilies: Yup.string()
    .test('dx-format', 'Use ICD-10 code prefixes such as M76.6 or Z47.1', (value) =>
      parseDxFamilies(value).every(isDxFamily),
    )
    .test(
      'dx-count',
      `Up to ${TEMPLATE_LIMITS.DX_FAMILIES} diagnosis families`,
      (value) => parseDxFamilies(value).length <= TEMPLATE_LIMITS.DX_FAMILIES,
    ),
  regions: Yup.array()
    .min(1, 'Select at least one body region')
    .max(TEMPLATE_LIMITS.REGIONS, `Up to ${TEMPLATE_LIMITS.REGIONS} regions`),
  measures: Yup.array()
    .of(
      Yup.object({
        name: Yup.string().trim().max(80, 'Measure must be at most 80 characters'),
        unit: Yup.string().trim().max(12, 'Unit must be at most 12 characters'),
      }),
    )
    .test('one-measure', 'Add at least one measure', (rows = []) =>
      rows.some((row) => filled(row.name)),
    ),
  outcome: Yup.object({
    name: Yup.string().trim().max(60, 'Outcome measure must be at most 60 characters'),
    cadenceDays: wholeNumber('Cadence', 1, 90).when('name', {
      is: filled,
      then: (schema) => schema.required('Cadence is required'),
    }),
    maxScore: wholeNumber('Maximum score', 1, 1000),
  }),
  phases: Yup.array()
    .of(
      Yup.object({
        name: Yup.string().trim().max(60, 'Phase name must be at most 60 characters'),
        timeframe: Yup.string().trim().max(40, 'Timeframe must be at most 40 characters'),
        gate: Yup.string().trim().max(200, 'Gate must be at most 200 characters'),
      }).test('complete', function complete(row) {
        if (!filled(row?.name) && !filled(row?.gate)) return true;
        if (!filled(row.name))
          return this.createError({ path: `${this.path}.name`, message: 'Name this phase' });
        if (!filled(row.gate)) {
          return this.createError({
            path: `${this.path}.gate`,
            message: 'Write the gate that opens the next phase',
          });
        }
        return true;
      }),
    )
    .test('one-phase', 'Add at least one phase', (rows = []) =>
      rows.some((row) => filled(row.name)),
    ),
  codes: Yup.array().min(1, 'Pick at least one procedure code'),
  subjectivePrompts: Yup.string().trim().max(240, 'Prompts must be at most 240 characters'),
  hepStartingSet: Yup.string().trim().max(240, 'Starting set must be at most 240 characters'),
  progressNoteEvery: wholeNumber('Progress note cadence', 1, 30).required(
    'Progress note cadence is required',
  ),
  changeNote: Yup.string().trim().max(200, 'Change note must be at most 200 characters'),
});
