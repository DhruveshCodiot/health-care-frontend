import * as Yup from 'yup';
import { fileProblem } from '@/constants/files';
import { PATTERNS } from '@/validations/commonValidation';
import {
  FIELD_TYPES,
  FORM_STATUS,
  HEX_COLOR,
  LIST_TYPES,
  TEXT_TYPES,
  isChoiceType,
  isQuestion,
  isUploadType,
  uploadFolder,
  uploadNoun,
} from './formConstants';

const T = FIELD_TYPES;
const trim = (value) => String(value ?? '').trim();
const filled = (value) => trim(value) !== '';
const toNumber = (value) => (filled(value) ? Number(value) : null);
/** Types whose answer is stored as a number. */
const NUMERIC_TYPES = [T.NUMBER, T.SCALE, T.RANGE, T.RATING];

/* ---------------------------------------------------------------------- ids */

/** A short client-side id; the server keeps it, so answers stay tied to their field. */
export const newId = (prefix) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

/** "Morning stiffness?" -> 'morning_stiffness' */
export const slugify = (text) =>
  trim(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);

/* ------------------------------------------------------------- builder form */

export const emptyOption = (label = '') => ({ id: newId('opt'), label, value: '' });

/**
 * A new field of the given type, as the builder edits it (everything a string or boolean).
 * It carries the settings of every type, so switching type loses nothing.
 */
export const emptyField = (type = T.SHORT_TEXT) => ({
  id: newId('fld'),
  type,
  label: '',
  help: '',
  required: false,
  placeholder: '',
  options: isChoiceType(type) ? [emptyOption('Option 1')] : [],
  // number
  min: '',
  max: '',
  // linear scale
  scaleMin: '1',
  scaleMax: '5',
  minLabel: '',
  maxLabel: '',
  // range slider
  rangeMin: '0',
  rangeMax: '100',
  rangeStep: '1',
  // star rating
  ratingMax: '5',
  // image / file upload
  maxFiles: '1',
});

/** Switching type keeps the question; choice types get a first option to edit. */
export const changeFieldType = (field, type) => ({
  ...field,
  type,
  required: isQuestion(type) ? field.required : false,
  options:
    isChoiceType(type) && field.options.length === 0 ? [emptyOption('Option 1')] : field.options,
});

/** A copy with new ids, placed right after the original by the caller. */
export const duplicateField = (field) => ({
  ...field,
  id: newId('fld'),
  options: field.options.map((option) => ({ ...option, id: newId('opt') })),
});

/** [a, b, c] with b moved to index 2 -> [a, c, b] */
export const moveItem = (list, from, to) => {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

const fieldToValues = (field) => ({
  ...emptyField(field.type),
  id: field.id,
  label: field.label ?? '',
  help: field.description ?? '',
  required: Boolean(field.required),
  placeholder: field.placeholder ?? '',
  options: [...(field.options ?? [])]
    .sort((a, b) => a.order - b.order)
    .map(({ id, label, value }) => ({ id, label, value })),
  min: field.validation?.min != null ? String(field.validation.min) : '',
  max: field.validation?.max != null ? String(field.validation.max) : '',
  ...(field.scale
    ? {
        scaleMin: String(field.scale.min),
        scaleMax: String(field.scale.max),
        minLabel: field.scale.minLabel ?? '',
        maxLabel: field.scale.maxLabel ?? '',
      }
    : {}),
  ...(field.range
    ? {
        rangeMin: String(field.range.min),
        rangeMax: String(field.range.max),
        rangeStep: String(field.range.step ?? 1),
      }
    : {}),
  ...(field.rating ? { ratingMax: String(field.rating.max) } : {}),
  ...(field.upload ? { maxFiles: String(field.upload.maxFiles ?? 1) } : {}),
});

/** Formik values for a new form, an existing one, or a copy of one (`duplicate`). */
export const formInitialValues = (form, { duplicate = false } = {}) => {
  if (!form) return { title: '', description: '', fields: [emptyField(T.SHORT_TEXT)] };
  const fields = [...form.fields].sort((a, b) => a.order - b.order).map(fieldToValues);
  return {
    title: duplicate ? `${form.title} (copy)` : form.title,
    description: form.description ?? '',
    fields: duplicate ? fields.map(duplicateField) : fields,
  };
};

/** Option values: kept once stored, otherwise derived from the label and made unique. */
const optionsPayload = (options) => {
  const used = new Set(options.map((option) => option.value).filter(Boolean));
  return options
    .filter((option) => filled(option.label))
    .map((option, order) => {
      let value = option.value;
      if (!value) {
        const base = slugify(option.label) || 'option';
        value = base;
        for (let n = 2; used.has(value); n += 1) value = `${base}_${n}`;
        used.add(value);
      }
      return { id: option.id, label: trim(option.label), value, order };
    });
};

/** The settings a type stores next to the common properties. */
const typeSettings = (field) => {
  const { type } = field;
  return {
    ...(TEXT_TYPES.includes(type) ? { placeholder: trim(field.placeholder) || null } : {}),
    ...(isChoiceType(type) ? { options: optionsPayload(field.options) } : {}),
    ...(type === T.NUMBER
      ? { validation: { min: toNumber(field.min), max: toNumber(field.max) } }
      : {}),
    ...(type === T.SCALE
      ? {
          scale: {
            min: Number(field.scaleMin),
            max: Number(field.scaleMax),
            minLabel: trim(field.minLabel) || null,
            maxLabel: trim(field.maxLabel) || null,
          },
        }
      : {}),
    ...(type === T.RANGE
      ? {
          range: {
            min: Number(field.rangeMin),
            max: Number(field.rangeMax),
            step: Number(field.rangeStep) || 1,
          },
        }
      : {}),
    ...(type === T.RATING ? { rating: { max: Number(field.ratingMax) || 5 } } : {}),
    ...(isUploadType(type)
      ? { upload: { folder: uploadFolder(type), maxFiles: Number(field.maxFiles) || 1 } }
      : {}),
  };
};

/**
 * Builder values -> the create / update payload. Every field carries its position (`order`),
 * so the stored form can be rendered without relying on array order.
 */
export const toFormPayload = (values, status = FORM_STATUS.DRAFT) => ({
  title: trim(values.title),
  description: trim(values.description) || null,
  status,
  fields: values.fields.map((field, order) => ({
    id: field.id,
    order,
    type: field.type,
    label: trim(field.label),
    description: trim(field.help) || null,
    required: isQuestion(field.type) && Boolean(field.required),
    ...typeSettings(field),
  })),
});

/* ------------------------------------------------------------------ answers */

/** The stored fields in display order. */
export const orderedFields = (form) => [...(form?.fields ?? [])].sort((a, b) => a.order - b.order);

export const scalePoints = (scale) => {
  const min = scale?.min ?? 1;
  const max = scale?.max ?? 5;
  return Array.from({ length: Math.max(max - min + 1, 0) }, (_, index) => min + index);
};

export const maxUploads = (field) => field.upload?.maxFiles ?? 1;
export const rangeOf = (field) => ({ min: 0, max: 100, step: 1, ...field.range });
export const starsOf = (field) => field.rating?.max ?? 5;

const emptyAnswer = (type) => {
  if (LIST_TYPES.includes(type)) return [];
  return type === T.TOGGLE ? false : '';
};

/** Empty answers for the fill-in form, keyed by field id. */
export const initialAnswers = (fields) =>
  Object.fromEntries(
    fields
      .filter((field) => isQuestion(field.type))
      .map((field) => [field.id, emptyAnswer(field.type)]),
  );

/** A just-picked file (not uploaded yet), as opposed to the id of a stored one. */
const isPicked = (value) => typeof Blob !== 'undefined' && value instanceof Blob;

const REQUIRED = 'This question is required';

/** A number typed into (or picked on) a control, between two limits. */
const numberRule = (label, min, max) => {
  let rule = Yup.number()
    .transform((value, original) => (filled(original) ? value : undefined))
    .typeError(`${label} must be a number`);
  if (min != null) rule = rule.min(min, `Enter ${min} or more`);
  if (max != null) rule = rule.max(max, `Enter ${max} or less`);
  return rule;
};

const textRule = (type) => {
  const rule = Yup.string().trim();
  switch (type) {
    case T.EMAIL:
      return rule.email('Enter a valid email address');
    case T.PHONE:
      return rule.matches(PATTERNS.PHONE, {
        message: 'Enter a valid phone number',
        excludeEmptyString: true,
      });
    case T.URL:
      return rule.url('Enter a full link, starting with https://');
    case T.COLOR:
      return rule.matches(HEX_COLOR, { message: 'Pick a color', excludeEmptyString: true });
    default:
      return rule;
  }
};

const answerRule = (field) => {
  const { type, required } = field;
  const label = field.label || 'This question';

  if (isUploadType(type)) {
    const most = maxUploads(field);
    const folder = field.upload?.folder ?? uploadFolder(type);
    const rule = Yup.array()
      .max(
        most,
        most === 1
          ? `Only one ${uploadNoun(type)} is allowed`
          : `Up to ${most} ${uploadNoun(type, 2)} are allowed`,
      )
      .test('files-fit', function validateFiles(files = []) {
        const problem = files
          .map((file) => (isPicked(file) ? fileProblem(file, folder) : null))
          .find(Boolean);
        return problem ? this.createError({ message: problem }) : true;
      });
    return required ? rule.min(1, REQUIRED) : rule;
  }
  if (LIST_TYPES.includes(type)) {
    const rule = Yup.array().of(Yup.string());
    return required ? rule.min(1, REQUIRED) : rule;
  }
  if (type === T.TOGGLE) {
    // A required switch is a confirmation ("I agree"): it has to be on.
    const rule = Yup.boolean();
    return required ? rule.oneOf([true], 'This has to be switched on') : rule;
  }
  if (NUMERIC_TYPES.includes(type)) {
    const limits = {
      [T.NUMBER]: field.validation ?? {},
      [T.SCALE]: field.scale ?? {},
      [T.RANGE]: rangeOf(field),
      [T.RATING]: { min: 1, max: starsOf(field) },
    }[type];
    const rule = numberRule(label, limits.min, limits.max);
    return required ? rule.required(REQUIRED) : rule;
  }
  const rule = textRule(type);
  return required ? rule.required(REQUIRED) : rule;
};

/** Validation for the fill-in form, built from the stored fields. */
export const buildAnswerSchema = (fields) =>
  Yup.object(
    Object.fromEntries(
      fields
        .filter((field) => isQuestion(field.type))
        .map((field) => [field.id, answerRule(field)]),
    ),
  );

const answerValue = async (field, raw, uploadFile) => {
  const { type } = field;
  if (isUploadType(type)) {
    const files = Array.isArray(raw) ? raw : [];
    const folder = field.upload?.folder ?? uploadFolder(type);
    // Stored ids stay as they are; a just-picked file is uploaded and becomes its new id.
    return Promise.all(
      files.map((file) => (isPicked(file) && uploadFile ? uploadFile(file, folder) : file)),
    );
  }
  if (LIST_TYPES.includes(type)) return Array.isArray(raw) ? raw : [];
  if (type === T.TOGGLE) return Boolean(raw);
  if (!filled(raw)) return null;
  if (NUMERIC_TYPES.includes(type)) return Number(raw);
  return type === T.COLOR ? trim(raw).toLowerCase() : trim(raw);
};

/**
 * Fill-in values -> what a response stores: one entry per question, in form order, with the
 * label as it was asked and the value (choice questions store the option `value`, upload
 * questions the ids of the files, uploaded here through `uploadFile(file, folder) => id`).
 */
export const toAnswers = (fields, values, uploadFile) =>
  Promise.all(
    fields
      .filter((field) => isQuestion(field.type))
      .map(async (field) => ({
        fieldId: field.id,
        label: field.label,
        type: field.type,
        value: await answerValue(field, values[field.id], uploadFile),
      })),
  );

/* ------------------------------------------------------------------ summary */

export const countQuestions = (form) =>
  (form?.fields ?? []).filter((field) => isQuestion(field.type)).length;

export const countRequired = (form) =>
  (form?.fields ?? []).filter((field) => field.required).length;
