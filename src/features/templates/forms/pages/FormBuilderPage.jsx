import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Form, Formik, useFormikContext } from 'formik';
import { ArrowLeft, Eye, PencilRuler, Rocket, Save } from 'lucide-react';
import { Badge, Button, Card, ErrorState, SkeletonCard, TabPanel, Tabs } from '@/components/common';
import { FormAlert } from '@/components/form';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES } from '@/constants/routes';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { formBuilderSchema } from '@/validations/formBuilderValidation';
import FormBuilder from '../components/FormBuilder';
import FormRenderer from '../components/FormRenderer';
import { FORM_STATUS, FORM_STATUS_META } from '../formConstants';
import { toFormPayload } from '../formHelpers';
import { useFormEditor } from '../formHooks';
import styles from '../components/Forms.module.css';

const FORMS_TAB = ROUTES.ORG_FORMS;
const TABS = { BUILD: 'build', PREVIEW: 'preview' };
const { DRAFT, PUBLISHED } = FORM_STATUS;

/** The preview uploads nothing: an upload answer shows where its file id would go. */
const previewUpload = (file) => `<file id of ${file.name}>`;

/** The form as it will be stored, filled in for a try-out; the answers are shown, not saved. */
const Preview = ({ status }) => {
  const { values } = useFormikContext();
  const stored = useMemo(() => toFormPayload(values, status), [values, status]);
  const [answers, setAnswers] = useState(null);

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <Card framed>
          <FormRenderer
            form={stored}
            onSubmit={setAnswers}
            submitLabel="Try submitting"
            uploadFile={previewUpload}
          />
        </Card>
      </div>
      <aside className={styles.aside}>
        <Card
          title={answers ? 'The response as stored' : 'The form as stored'}
          subtitle={
            answers
              ? 'One entry per question: its id, label and value. Nothing is saved or uploaded here.'
              : 'Each field keeps its label, type, required flag, options and order.'
          }
          actions={
            answers && (
              <Button variant="ghost" size="sm" onClick={() => setAnswers(null)}>
                Show form
              </Button>
            )
          }
        >
          {/* A scrolling region has to be reachable by keyboard. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <pre className={styles.json} tabIndex={0} aria-label="Stored data">
            {JSON.stringify(answers ? { answers } : stored, null, 2)}
          </pre>
        </Card>
      </aside>
    </div>
  );
};

/** Build / preview tabs and the save bar (inside the page's <Formik>). */
const Workspace = ({ form, statusRef, onCancel }) => {
  const { values, errors, status, isSubmitting, submitCount, submitForm } = useFormikContext();
  const tabsId = useId();
  const [tab, setTab] = useState(TABS.BUILD);
  const [activeId, setActiveId] = useState(() => values.fields[0]?.id ?? null);
  const handledSubmitRef = useRef(0);

  // After a failed save, go back to the builder and open the first question with a problem.
  useEffect(() => {
    if (isSubmitting || submitCount === handledSubmitRef.current) return;
    handledSubmitRef.current = submitCount;
    if (Object.keys(errors).length === 0) return;
    setTab(TABS.BUILD);
    if (Array.isArray(errors.fields)) {
      const index = errors.fields.findIndex(Boolean);
      if (index !== -1) setActiveId(values.fields[index]?.id ?? null);
    }
  }, [isSubmitting, submitCount, errors, values.fields]);

  const save = (next) => {
    statusRef.current = next;
    submitForm();
  };
  const published = form?.status === PUBLISHED;

  return (
    <div className={styles.workspace}>
      <Tabs
        tabs={[
          { key: TABS.BUILD, label: 'Build', icon: PencilRuler, count: values.fields.length },
          { key: TABS.PREVIEW, label: 'Preview', icon: Eye },
        ]}
        active={tab}
        onChange={setTab}
        variant="pills"
        label="Form builder views"
        idPrefix={tabsId}
      />

      <TabPanel idPrefix={tabsId} tabKey={tab}>
        {tab === TABS.BUILD ? (
          <Form
            noValidate
            aria-label="Form builder"
            // Enter in a text field must not save the form.
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.target.tagName === 'INPUT') event.preventDefault();
            }}
            onSubmit={(event) => event.preventDefault()}
          >
            <FormBuilder activeId={activeId} onActivate={setActiveId} />
          </Form>
        ) : (
          <Preview status={form?.status} />
        )}
      </TabPanel>

      <FormAlert>{status?.error}</FormAlert>

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        {form && (
          <Badge variant={FORM_STATUS_META[form.status]?.variant} dot>
            {FORM_STATUS_META[form.status]?.label}
          </Badge>
        )}
        <div className={styles.actionsEnd}>
          {!published && (
            <Button
              variant="outline"
              icon={Save}
              onClick={() => save(DRAFT)}
              disabled={isSubmitting}
            >
              Save draft
            </Button>
          )}
          <Button icon={Rocket} onClick={() => save(PUBLISHED)} loading={isSubmitting}>
            {published ? 'Save changes' : 'Publish form'}
          </Button>
        </div>
      </div>
    </div>
  );
};

/**
 * The dynamic form builder: new (`/admin/templates/forms/new`, optionally `?copy=<id>`) or
 * edit (`/admin/templates/forms/:id`).
 */
const FormBuilderPage = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const copyOf = id ? null : searchParams.get('copy');
  const navigate = useNavigate();
  const backToForms = useCallback(() => navigate(FORMS_TAB), [navigate]);
  const editor = useFormEditor({ id, copyOf, onSaved: backToForms });
  const { form } = editor;
  const statusRef = useRef(PUBLISHED);

  let content;
  if (editor.error) {
    content = (
      <Card>
        <ErrorState
          title="Unable to load the form"
          message={editor.error.message}
          onRetry={editor.reload}
        />
      </Card>
    );
  } else if (editor.loading) {
    content = (
      <div className="stack">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={6} />
      </div>
    );
  } else {
    content = (
      <Formik
        key={id ?? copyOf ?? 'new'}
        initialValues={editor.initialValues}
        validationSchema={formBuilderSchema}
        onSubmit={(values, helpers) => editor.save(values, helpers, statusRef.current)}
      >
        <Workspace form={form} statusRef={statusRef} onCancel={backToForms} />
      </Formik>
    );
  }

  return (
    <PageContainer
      title={id ? (form ? `Edit ${form.title}` : 'Edit form') : 'New form'}
      subtitle="Add questions, mark the required ones, drag them into order — the form is stored as data and rendered from it."
      actions={
        <Button variant="outline" icon={ArrowLeft} to={FORMS_TAB}>
          Back to forms
        </Button>
      }
    >
      {content}
    </PageContainer>
  );
};

export default FormBuilderPage;
