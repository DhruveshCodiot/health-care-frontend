import { ClipboardList, Copy, Inbox, Pencil, Trash2 } from 'lucide-react';
import { Badge, Button, Drawer } from '@/components/common';
import { fileHint } from '@/constants/files';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatDate } from '@/utils/formatDate';
import {
  FIELD_TYPES,
  FORM_STATUS_META,
  fieldTypeMeta,
  isQuestion,
  isUploadType,
  uploadFolder,
  uploadNoun,
} from '../formConstants';
import {
  countQuestions,
  countRequired,
  maxUploads,
  orderedFields,
  rangeOf,
  starsOf,
} from '../formHelpers';
import styles from './Forms.module.css';

const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
const editPath = (form) => buildPath(ROUTES.ORG_FORM_EDIT, { id: form.id });
const copyPath = (form) => `${ROUTES.ORG_FORM_NEW}?copy=${form.id}`;

const FormStatus = ({ form }) => {
  const meta = FORM_STATUS_META[form.status] ?? FORM_STATUS_META.draft;
  return (
    <Badge variant={meta.variant} dot size="sm">
      {meta.label}
    </Badge>
  );
};

/** One form in the grid. The card opens the outline panel. */
export const FormCard = ({ form, onOpen }) => (
  <article className={styles.card}>
    <span className={styles.cardIcon} aria-hidden="true">
      <ClipboardList size={20} />
    </span>
    <div className={styles.cardBody}>
      <div className={styles.cardHead}>
        <FormStatus form={form} />
        <span className={styles.cardDate}>{formatDate(form.updatedAt)}</span>
      </div>
      <h3 className={styles.cardTitle}>
        <button type="button" onClick={() => onOpen(form)}>
          {form.title}
        </button>
      </h3>
      {form.description && <p className={styles.cardText}>{form.description}</p>}
      <div className={styles.cardFoot}>
        <span>
          {count(countQuestions(form), 'question')} · {countRequired(form)} required
        </span>
        <span className={styles.cardResponses}>
          <Inbox size={13} aria-hidden="true" />
          {count(form.responseCount ?? 0, 'response')}
        </span>
      </div>
    </div>
  </article>
);

const fieldDetail = (field) => {
  if (field.options?.length) return field.options.map((option) => option.label).join(' · ');
  if (field.type === FIELD_TYPES.SCALE && field.scale) {
    const { min, max, minLabel, maxLabel } = field.scale;
    return `${min}${minLabel ? ` (${minLabel})` : ''} to ${max}${maxLabel ? ` (${maxLabel})` : ''}`;
  }
  if (isUploadType(field.type)) {
    const most = maxUploads(field);
    const count =
      most === 1 ? `1 ${uploadNoun(field.type)}` : `Up to ${most} ${uploadNoun(field.type, 2)}`;
    return `${count} · ${fileHint(field.upload?.folder ?? uploadFolder(field.type))}`;
  }
  if (field.type === FIELD_TYPES.RANGE) {
    const { min, max, step } = rangeOf(field);
    return `${min} to ${max}, in steps of ${step}`;
  }
  if (field.type === FIELD_TYPES.RATING) return `1 to ${starsOf(field)} stars`;
  return field.description ?? '';
};

/** The form's outline (every field in order) in a side panel, with its actions. */
export const FormDetails = ({ form, canManage, onClose, onDelete }) => {
  if (!form) return null;
  let number = 0;
  return (
    <Drawer
      open
      onClose={onClose}
      size="lg"
      title={form.title}
      subtitle={`${count(countQuestions(form), 'question')} · ${count(form.responseCount ?? 0, 'response')} · ${form.owner}`}
      footer={
        canManage && (
          <div className={styles.drawerActions}>
            <Button icon={Pencil} to={editPath(form)}>
              Edit form
            </Button>
            <Button variant="outline" icon={Copy} to={copyPath(form)}>
              Duplicate
            </Button>
            <Button variant="ghost" icon={Trash2} onClick={() => onDelete(form)}>
              Delete
            </Button>
          </div>
        )
      }
    >
      <div className={styles.outlineWrap}>
        {form.description && <p className={styles.note}>{form.description}</p>}
        <ol className={styles.outline} aria-label="Fields in order">
          {orderedFields(form).map((field) => {
            const meta = fieldTypeMeta(field.type);
            const Icon = meta.icon;
            const question = isQuestion(field.type);
            if (question) number += 1;
            const detail = fieldDetail(field);
            return (
              <li key={field.id} className={question ? undefined : styles.outlineSection}>
                <span className={styles.outlineIndex} aria-hidden="true">
                  {question ? number : '§'}
                </span>
                <div>
                  <strong>
                    {field.label}
                    {field.required && (
                      <span className={styles.asterisk} title="Required">
                        {' '}
                        *
                      </span>
                    )}
                  </strong>
                  <span className={styles.outlineType}>
                    <Icon size={13} aria-hidden="true" /> {meta.label}
                    {field.required && ' · required'}
                  </span>
                  {detail && <p>{detail}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </Drawer>
  );
};
