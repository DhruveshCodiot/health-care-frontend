import * as Yup from 'yup';
import { FIELD_TYPES, FORM_LIMITS, isChoiceType } from '@/features/templates/forms/formConstants';
import { requiredString } from './commonValidation';

const filled = (value) => String(value ?? '').trim() !== '';
const optionalNumber = (label) =>
  Yup.number()
    .transform((value, original) => (filled(original) ? value : undefined))
    .typeError(`${label} must be a number`);

const requiredNumber = (label) => optionalNumber(label).required(`${label} is required`);
/** A rule that only applies to range sliders. */
const forRange = (rule) =>
  Yup.mixed().when('type', {
    is: FIELD_TYPES.RANGE,
    then: () => rule,
    otherwise: (schema) => schema,
  });

const optionSchema = Yup.object({
  label: Yup.string()
    .trim()
    .required('Option text is required')
    .max(FORM_LIMITS.OPTION, `At most ${FORM_LIMITS.OPTION} characters`),
});

const fieldSchema = Yup.object({
  label: Yup.string()
    .trim()
    .required('Question text is required')
    .max(FORM_LIMITS.LABEL, `At most ${FORM_LIMITS.LABEL} characters`),
  help: Yup.string().trim().max(FORM_LIMITS.HELP, `At most ${FORM_LIMITS.HELP} characters`),
  options: Yup.array().when('type', {
    is: isChoiceType,
    then: (schema) =>
      schema
        .of(optionSchema)
        .min(1, 'Add at least one option')
        .max(FORM_LIMITS.OPTIONS, `Up to ${FORM_LIMITS.OPTIONS} options`)
        .test('unique', 'Two options have the same text', (options = []) => {
          const labels = options
            .map((option) =>
              String(option?.label ?? '')
                .trim()
                .toLowerCase(),
            )
            .filter(Boolean);
          return new Set(labels).size === labels.length;
        }),
    otherwise: (schema) => schema,
  }),
  min: optionalNumber('Minimum'),
  max: optionalNumber('Maximum').when(['type', 'min'], ([type, min], schema) =>
    type === FIELD_TYPES.NUMBER && filled(min) && Number.isFinite(Number(min))
      ? schema.min(Number(min), 'Maximum must not be below the minimum')
      : schema,
  ),
  rangeMin: forRange(requiredNumber('Minimum value')),
  rangeMax: forRange(
    requiredNumber('Maximum value').test(
      'above-min',
      'Maximum value must be above the minimum',
      function aboveMin(value) {
        const min = Number(this.parent.rangeMin);
        return value == null || !Number.isFinite(min) || value > min;
      },
    ),
  ),
  rangeStep: forRange(requiredNumber('Step').moreThan(0, 'Step must be above 0')),
});

/** A form needs a title and at least one complete question before it can be saved. */
export const formBuilderSchema = Yup.object({
  title: requiredString('Form title', FORM_LIMITS.TITLE),
  description: Yup.string()
    .trim()
    .max(FORM_LIMITS.DESCRIPTION, `At most ${FORM_LIMITS.DESCRIPTION} characters`),
  fields: Yup.array()
    .of(fieldSchema)
    .min(1, 'Add at least one question')
    .max(FORM_LIMITS.FIELDS, `Up to ${FORM_LIMITS.FIELDS} questions`),
});
