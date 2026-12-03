import { useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ClipboardList,
  FileStack,
  LayoutTemplate,
  MapPinned,
  Plus,
  Route,
  UsersRound,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SearchInput,
  Select,
  SkeletonCard,
  StatCard,
  TabPanel,
  Tabs,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import { ROUTES } from '@/constants/routes';
import { useOrgAccess } from '@/features/organization/organizationHooks';
import { MappingTable, TemplateCard, TemplateDetails } from '../components/TemplateLibrary';
import { FormCard, FormDetails } from '../forms/components/FormsLibrary';
import { FORM_STATUS_OPTIONS } from '../forms/formConstants';
import { useForms } from '../forms/formHooks';
import { TEMPLATE_STATUS, TEMPLATE_STATUS_OPTIONS } from '../templateConstants';
import { describeRegions, summarizeTemplates } from '../templateHelpers';
import { useTemplates } from '../templateHooks';
import styles from '../components/Templates.module.css';

const TABS = { LIBRARY: 'library', MAPPING: 'mapping', FORMS: 'forms' };
const TAB_KEYS = Object.values(TABS);

const matches = (template, search) =>
  !search ||
  [template.name, template.code, ...describeRegions(template.matcher.regions)]
    .concat(template.matcher.dxFamilies)
    .some((text) => text.toLowerCase().includes(search));

/**
 * Care templates (`/admin/templates`): the library the clinic authors, the mapping that
 * decides which template an evaluation starts from, and the dynamic forms the clinic builds
 * (`?tab=forms`). Authoring happens in the wizard and in the form builder.
 */
const TemplatesPage = () => {
  const { templates, loading, error, reload, statusChange, deletion } = useTemplates();
  const { can } = useOrgAccess();
  const canManage = can(OP.TEMPLATES_MANAGE);
  const formLibrary = useForms();
  const { forms } = formLibrary;
  const tabsId = useId();
  // The tab lives in the URL, so the form builder can come back to "Forms".
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = TAB_KEYS.includes(requested) ? requested : TABS.LIBRARY;
  const setTab = (next) =>
    setSearchParams(next === TABS.LIBRARY ? {} : { tab: next }, { replace: true });
  const onForms = tab === TABS.FORMS;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [formStatus, setFormStatus] = useState('');
  const [openId, setOpenId] = useState(null);
  const [openFormId, setOpenFormId] = useState(null);

  const summary = useMemo(() => summarizeTemplates(templates), [templates]);
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return templates.filter(
      (template) => (!status || template.status === status) && matches(template, term),
    );
  }, [templates, search, status]);
  // Read from the list, so the panel shows the template as it is after an action.
  const opened = templates.find((template) => template.id === openId) ?? null;
  const open = (template) => setOpenId(template.id);
  const shownForms = useMemo(() => {
    const term = search.trim().toLowerCase();
    return forms.filter(
      (form) =>
        (!formStatus || form.status === formStatus) &&
        (!term || `${form.title} ${form.description ?? ''}`.toLowerCase().includes(term)),
    );
  }, [forms, search, formStatus]);
  const openedForm = forms.find((form) => form.id === openFormId) ?? null;

  const statusTarget = statusChange.target;
  const restoring = statusTarget?.status === TEMPLATE_STATUS.ARCHIVED;

  const newButton = canManage && (
    <Button icon={Plus} to={ROUTES.ORG_TEMPLATE_NEW}>
      New template
    </Button>
  );
  const newFormButton = canManage && (
    <Button icon={Plus} to={ROUTES.ORG_FORM_NEW}>
      New form
    </Button>
  );

  let formList;
  if (formLibrary.error) {
    formList = (
      <Card>
        <ErrorState
          title="Unable to load forms"
          message={formLibrary.error.message}
          onRetry={formLibrary.reload}
        />
      </Card>
    );
  } else if (formLibrary.loading) {
    formList = (
      <div className="grid grid-3">
        <SkeletonCard lines={3} />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={3} />
      </div>
    );
  } else if (shownForms.length === 0) {
    const filtered = Boolean(search.trim() || formStatus);
    formList = (
      <Card>
        <EmptyState
          icon={ClipboardList}
          title={filtered ? 'No forms match' : 'No forms yet'}
          description={
            filtered
              ? 'Try another search or status.'
              : 'Build your first form: add questions, mark the required ones and publish.'
          }
          action={!filtered && newFormButton}
        />
      </Card>
    );
  } else {
    formList = (
      <ul className={styles.grid} aria-label="Forms">
        {shownForms.map((form) => (
          <li key={form.id}>
            <FormCard form={form} onOpen={(item) => setOpenFormId(item.id)} />
          </li>
        ))}
      </ul>
    );
  }

  let library;
  if (error) {
    library = (
      <Card>
        <ErrorState title="Unable to load templates" message={error.message} onRetry={reload} />
      </Card>
    );
  } else if (loading) {
    library = (
      <div className="grid grid-3">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
      </div>
    );
  } else if (shown.length === 0) {
    const filtered = Boolean(search.trim() || status);
    library = (
      <Card>
        <EmptyState
          icon={LayoutTemplate}
          title={filtered ? 'No templates match' : 'No templates yet'}
          description={
            filtered
              ? 'Try another search or status.'
              : 'Author your first template: name it, pick where it applies, and publish.'
          }
          action={!filtered && newButton}
        />
      </Card>
    );
  } else {
    library = (
      <ul className={styles.grid} aria-label="Templates">
        {shown.map((template) => (
          <li key={template.id}>
            <TemplateCard template={template} onOpen={open} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <PageContainer
      title="Templates"
      subtitle="What an evaluation starts from when a complaint matches — authored by your clinic, versioned on every publish."
      actions={onForms ? newFormButton : newButton}
    >
      <div className="grid grid-4">
        <StatCard
          title="Active templates"
          value={summary.active}
          icon={FileStack}
          tone="primary"
          loading={loading}
        />
        <StatCard
          title="Drafts"
          value={summary.drafts}
          icon={LayoutTemplate}
          tone="warning"
          loading={loading}
        />
        <StatCard
          title="Body regions covered"
          value={summary.regions}
          icon={MapPinned}
          tone="info"
          loading={loading}
        />
        <StatCard
          title="Patients on a template"
          value={summary.patients}
          icon={UsersRound}
          tone="success"
          loading={loading}
        />
      </div>

      <div className={styles.toolbar}>
        <Tabs
          tabs={[
            { key: TABS.LIBRARY, label: 'Library', icon: LayoutTemplate, count: templates.length },
            { key: TABS.MAPPING, label: 'The mapping', icon: Route, count: summary.active },
            { key: TABS.FORMS, label: 'Forms', icon: ClipboardList, count: forms.length },
          ]}
          active={tab}
          onChange={setTab}
          variant="pills"
          label="Template views"
          idPrefix={tabsId}
        />
        {tab === TABS.LIBRARY && (
          <div className={styles.filters}>
            <SearchInput
              value={search}
              onChange={setSearch}
              label="Search templates"
              placeholder="Search name, id, region or dx…"
              className={styles.search}
            />
            <Select
              label="Filter by status"
              hideLabel
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              options={TEMPLATE_STATUS_OPTIONS}
              placeholder="All statuses"
              containerClassName={styles.statusFilter}
            />
          </div>
        )}
        {onForms && (
          <div className={styles.filters}>
            <SearchInput
              value={search}
              onChange={setSearch}
              label="Search forms"
              placeholder="Search form title…"
              className={styles.search}
            />
            <Select
              label="Filter forms by status"
              hideLabel
              value={formStatus}
              onChange={(event) => setFormStatus(event.target.value)}
              options={FORM_STATUS_OPTIONS}
              placeholder="All statuses"
              containerClassName={styles.statusFilter}
            />
          </div>
        )}
      </div>

      <TabPanel idPrefix={tabsId} tabKey={tab}>
        {onForms ? (
          formList
        ) : tab === TABS.LIBRARY || error || loading ? (
          library
        ) : (
          <Card padding="none">
            <MappingTable templates={templates} onOpen={open} />
          </Card>
        )}
      </TabPanel>

      <TemplateDetails
        template={opened}
        canManage={canManage}
        onClose={() => setOpenId(null)}
        onStatus={statusChange.open}
        onDelete={deletion.open}
      />

      <FormDetails
        form={openedForm}
        canManage={canManage}
        onClose={() => setOpenFormId(null)}
        onDelete={formLibrary.deletion.open}
      />

      <ConfirmDialog
        open={formLibrary.deletion.isOpen}
        title={`Delete the form ${formLibrary.deletion.target?.title}?`}
        message="The form and its questions are removed. Responses already collected stay on the patient records. This cannot be undone."
        confirmLabel="Delete form"
        loading={formLibrary.deletion.busy}
        onConfirm={async () => {
          await formLibrary.deletion.confirm();
          setOpenFormId(null);
        }}
        onCancel={formLibrary.deletion.close}
      />

      <ConfirmDialog
        open={statusChange.isOpen}
        title={restoring ? `Restore ${statusTarget?.name}?` : `Archive ${statusTarget?.name}?`}
        message={
          restoring
            ? 'The template fires again on the next matching evaluation.'
            : 'The template stops firing on new evaluations. Running episodes keep the version they started on, and it can be restored later.'
        }
        confirmLabel={restoring ? 'Restore template' : 'Archive template'}
        variant={restoring ? 'primary' : 'danger'}
        loading={statusChange.busy}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.close}
      />

      <ConfirmDialog
        open={deletion.isOpen}
        title={`Delete the draft ${deletion.target?.name}?`}
        message="The draft was never published, so nothing else depends on it. This cannot be undone."
        confirmLabel="Delete draft"
        loading={deletion.busy}
        onConfirm={async () => {
          await deletion.confirm();
          setOpenId(null);
        }}
        onCancel={deletion.close}
      />
    </PageContainer>
  );
};

export default TemplatesPage;
