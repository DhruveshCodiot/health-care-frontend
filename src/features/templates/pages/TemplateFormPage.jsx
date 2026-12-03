import { useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Formik } from 'formik';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, ErrorState, SkeletonCard } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES } from '@/constants/routes';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { templateSchema } from '@/validations/templateValidation';
import TemplateWizard from '../components/TemplateWizard';
import { useTemplateEditor } from '../templateHooks';

/**
 * The template authoring wizard: new (`/admin/templates/new`, optionally `?copy=<id>` to start
 * from a copy) or edit (`/admin/templates/:id`). Publishing an existing template creates its
 * next version.
 */
const TemplateFormPage = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const copyOf = id ? null : searchParams.get('copy');
  const navigate = useNavigate();
  const backToLibrary = useCallback(() => navigate(ROUTES.ORG_TEMPLATES), [navigate]);
  const editor = useTemplateEditor({ id, copyOf, onSaved: backToLibrary });
  const { template } = editor;

  const title = id ? (template ? `Edit ${template.name}` : 'Edit template') : 'New template';
  const subtitle = template?.version
    ? `v${template.version} is live · publishing creates the next version, running episodes keep theirs`
    : 'Authoring · the engine checks each step · nothing exists until you publish';

  let content;
  if (editor.error) {
    content = (
      <Card>
        <ErrorState
          title="Unable to load the template"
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
        validationSchema={templateSchema}
        onSubmit={editor.publish}
        validateOnMount
      >
        <TemplateWizard editor={editor} onCancel={backToLibrary} />
      </Formik>
    );
  }

  return (
    <PageContainer
      title={title}
      subtitle={subtitle}
      actions={
        <Button variant="outline" icon={ArrowLeft} to={ROUTES.ORG_TEMPLATES}>
          Back to templates
        </Button>
      }
    >
      {content}
    </PageContainer>
  );
};

export default TemplateFormPage;
