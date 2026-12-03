import { useMemo } from 'react';
import { Form, Formik } from 'formik';
import { Clock, Send } from 'lucide-react';
import { Button } from '@/components/common';
import {
  FormAlert,
  FormDatePicker,
  FormInput,
  FormRadio,
  FormSelect,
  FormTextarea,
} from '@/components/form';
import { fileService } from '@/services/fileService';
import { normalizeError } from '@/utils/error';
import { FIELD_TYPES } from '../formConstants';
import { buildAnswerSchema, initialAnswers, orderedFields, toAnswers } from '../formHelpers';
import {
  CheckboxGroup,
  ColorAnswer,
  MultiSelectAnswer,
  RangeAnswer,
  RatingAnswer,
  ScaleGroup,
  ToggleAnswer,
  UploadAnswer,
} from './AnswerControls';
import styles from './Forms.module.css';

const T = FIELD_TYPES;

/** One stored field as its fill-in control. */
const FieldControl = ({ field }) => {
  const common = {
    name: field.id,
    label: field.label,
    required: field.required,
    helperText: field.description ?? undefined,
  };
  const placeholder = field.placeholder ?? undefined;
  const choices = (field.options ?? []).map(({ value, label }) => ({ value, label }));

  switch (field.type) {
    case T.SECTION:
      return (
        <div className={styles.sectionBreak}>
          <h3>{field.label}</h3>
          {field.description && <p>{field.description}</p>}
        </div>
      );
    case T.PARAGRAPH:
      return <FormTextarea {...common} rows={3} placeholder={placeholder} />;
    case T.EMAIL:
      return <FormInput {...common} type="email" autoComplete="email" placeholder={placeholder} />;
    case T.PHONE:
      return <FormInput {...common} type="tel" autoComplete="tel" placeholder={placeholder} />;
    case T.URL:
      return (
        <FormInput {...common} type="url" inputMode="url" placeholder={placeholder ?? 'https://'} />
      );
    case T.NUMBER:
      return <FormInput {...common} inputMode="decimal" placeholder={placeholder} />;
    case T.DATE:
      return <FormDatePicker {...common} />;
    case T.TIME:
      return <FormDatePicker {...common} mode="time" icon={Clock} />;
    case T.DATETIME:
      return <FormDatePicker {...common} mode="datetime-local" />;
    case T.SINGLE_CHOICE:
      return (
        <div className={styles.radioStack}>
          <FormRadio {...common} options={choices} />
        </div>
      );
    case T.DROPDOWN:
      return <FormSelect {...common} options={choices} placeholder="Choose…" />;
    case T.MULTI_SELECT:
      return <MultiSelectAnswer field={field} />;
    case T.MULTI_CHOICE:
      return <CheckboxGroup field={field} />;
    case T.TOGGLE:
      return <ToggleAnswer field={field} />;
    case T.SCALE:
      return <ScaleGroup field={field} />;
    case T.RANGE:
      return <RangeAnswer field={field} />;
    case T.RATING:
      return <RatingAnswer field={field} />;
    case T.COLOR:
      return <ColorAnswer field={field} />;
    case T.IMAGE:
    case T.FILE:
      return <UploadAnswer field={field} />;
    default:
      return <FormInput {...common} placeholder={placeholder} />;
  }
};

const uploadToFiles = (file, folder) => fileService.resolveFileId(file, folder);

/**
 * Renders a stored form (`{ title, description, fields }`) as a fill-in form: fields in their
 * stored order, required ones validated, answers handed to `onSubmit` in the stored shape
 * (`[{ fieldId, label, type, value }]`). Images and files are uploaded on submit through the
 * shared file API (`uploadFile(file, folder) => id`); pass your own to change that (the
 * builder's preview uploads nothing).
 *
 * @param {{ form: object, onSubmit: (answers: object[]) => void | Promise<void>,
 *   submitLabel?: string,
 *   uploadFile?: (file: File, folder: string) => string | Promise<string> }} props
 */
const FormRenderer = ({ form, onSubmit, submitLabel = 'Submit', uploadFile = uploadToFiles }) => {
  const fields = useMemo(() => orderedFields(form), [form]);
  const initialValues = useMemo(() => initialAnswers(fields), [fields]);
  const schema = useMemo(() => buildAnswerSchema(fields), [fields]);

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={schema}
      enableReinitialize
      onSubmit={async (values, helpers) => {
        helpers.setStatus(undefined);
        try {
          await onSubmit(await toAnswers(fields, values, uploadFile));
        } catch (error) {
          helpers.setStatus({ error: normalizeError(error).message });
        }
        helpers.setSubmitting(false);
      }}
    >
      {({ status, isSubmitting }) => (
        <Form noValidate aria-label={form.title || 'Form'} className={styles.rendered}>
          <header className={styles.renderedHead}>
            <h2>{form.title || 'Untitled form'}</h2>
            {form.description && <p>{form.description}</p>}
            {fields.some((field) => field.required) && (
              <span className={styles.requiredNote}>
                <span className={styles.asterisk} aria-hidden="true">
                  *
                </span>{' '}
                Required question
              </span>
            )}
          </header>
          {fields.map((field) => (
            <div key={field.id} className={styles.renderedField}>
              <FieldControl field={field} />
            </div>
          ))}
          <FormAlert>{status?.error}</FormAlert>
          <div>
            <Button type="submit" icon={Send} loading={isSubmitting}>
              {submitLabel}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  );
};

export default FormRenderer;
