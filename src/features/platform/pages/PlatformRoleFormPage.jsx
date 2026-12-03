import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Form, Formik } from 'formik';
import { ArrowLeft, Info, Lock, Save } from 'lucide-react';
import { Badge, Button, Card, ErrorState, SkeletonCard, StatusBadge } from '@/components/common';
import { FormAlert, FormInput, FormSelect, FormTextarea } from '@/components/form';
import PageContainer from '@/components/layout/PageContainer';
import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_ACTIONS,
  PLATFORM_PERMISSIONS as PP,
} from '@/constants/platformPermissions';
import { ROUTES } from '@/constants/routes';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { platformRoleSchema } from '@/validations/platformValidation';
import PermissionMatrix from '../components/PermissionMatrix';
import { STATUS_OPTIONS } from '../platformConstants';
import { accessLevel, summarizePermissions } from '../platformHelpers';
import { usePlatformAccess, useRoleEditor } from '../platformHooks';
import styles from '../components/Platform.module.css';

const ACTION_LABELS = Object.fromEntries(PLATFORM_ACTIONS.map((item) => [item.key, item.label]));

/** Live summary of the permissions being granted. */
const RoleSummary = ({ values, role }) => {
  const modules = summarizePermissions(values.permissions);
  return (
    <Card title="Summary" className={styles.summary}>
      <div className={styles.stacked}>
        <span className={styles.summaryCount}>
          {values.permissions.length}
          <span className={styles.meta}> / {ALL_PLATFORM_PERMISSIONS.length} permissions</span>
        </span>
        <span className={styles.meta}>
          {accessLevel(values.permissions)}
          {role
            ? ` · ${role.staffCount} staff ${role.staffCount === 1 ? 'member' : 'members'}`
            : ''}
        </span>
      </div>
      {modules.length > 0 ? (
        <ul className={styles.summaryList} aria-label="Granted permissions">
          {modules.map((module) => (
            <li key={module.key}>
              <strong>{module.label}</strong>
              <span className={styles.chips}>
                {module.actions.map((action) => (
                  <Badge key={action} size="sm" variant="primary">
                    {ACTION_LABELS[action]}
                  </Badge>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.metaWrap}>Nothing selected yet.</p>
      )}
    </Card>
  );
};

/**
 * Platform role: create (`/roles/new`) or open (`/roles/:id`). Editable with `roles.create` /
 * `roles.edit`; read-only otherwise and for the built-in Super Admin role.
 */
const PlatformRoleFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = usePlatformAccess();
  const onSaved = useCallback(() => navigate(ROUTES.PLATFORM_ROLES), [navigate]);
  const editor = useRoleEditor(id, onSaved);
  const { role } = editor;

  const back = (
    <Button variant="ghost" icon={ArrowLeft} to={ROUTES.PLATFORM_ROLES}>
      Back to roles
    </Button>
  );

  if (id && editor.error) {
    return (
      <PageContainer title="Role" actions={back}>
        <Card>
          <ErrorState
            title={editor.notFound ? 'Role not found' : 'Unable to load the role'}
            message={
              editor.notFound
                ? 'It may have been deleted or the link is incorrect.'
                : editor.error.message
            }
            onRetry={editor.notFound ? undefined : editor.reload}
          />
        </Card>
      </PageContainer>
    );
  }

  if (editor.loading) {
    return (
      <PageContainer title="Role" actions={back}>
        <SkeletonCard lines={4} />
        <SkeletonCard lines={10} />
      </PageContainer>
    );
  }

  const editable = id ? can(PP.ROLES_EDIT) && !role?.system : can(PP.ROLES_CREATE);
  const title = id ? role.name : 'New role';

  return (
    <PageContainer
      title={title}
      documentTitle={id ? `${role.name} · Role` : 'New role'}
      subtitle={
        id
          ? `${role.id} · ${role.description || 'Platform role'}`
          : 'Name the role and choose what it can do in each platform module'
      }
      actions={back}
    >
      <Formik
        key={role?.id ?? 'new'}
        initialValues={editor.initialValues}
        validationSchema={platformRoleSchema}
        onSubmit={editor.submit}
      >
        {({ values, isSubmitting, status, dirty }) => (
          <Form noValidate className={styles.form} aria-label={id ? 'Edit role' : 'New role'}>
            {role?.system && (
              <div className={styles.notice} role="note">
                <Lock size={16} aria-hidden="true" />
                <span>
                  Super Admin is built in: it always has every permission and can&apos;t be edited,
                  deactivated or deleted.
                </span>
              </div>
            )}
            {id && !role?.system && !editable && (
              <div className={styles.notice} role="note">
                <Info size={16} aria-hidden="true" />
                <span>You can view this role. Changing it needs the “Roles: Edit” permission.</span>
              </div>
            )}

            <div className={styles.layout}>
              <div className={styles.sections}>
                <Card title="Role details" actions={id && <StatusBadge status={role.status} />}>
                  <fieldset disabled={!editable} className={`form-grid ${styles.fieldset}`}>
                    <FormInput
                      name="name"
                      label="Role name"
                      required
                      placeholder="e.g. Onboarding Specialist"
                    />
                    <FormSelect
                      name="status"
                      label="Status"
                      required
                      options={STATUS_OPTIONS}
                      helperText="Staff with an inactive role can't sign in."
                    />
                    <div className="span-2">
                      <FormTextarea
                        name="description"
                        label="Description"
                        rows={2}
                        placeholder="What is this role for?"
                      />
                    </div>
                  </fieldset>
                </Card>

                <Card
                  title="Permissions"
                  subtitle="Create, Edit, Delete and Active / inactive include View. A dash means the module doesn't have that action."
                >
                  <PermissionMatrix name="permissions" readOnly={!editable} />
                </Card>
              </div>

              <RoleSummary values={values} role={role} />
            </div>

            {editable && (
              <div className={styles.footer}>
                <FormAlert>{status?.error}</FormAlert>
                <div className="form-actions">
                  <Button variant="outline" to={ROUTES.PLATFORM_ROLES} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    icon={Save}
                    loading={isSubmitting}
                    disabled={Boolean(id) && !dirty}
                  >
                    {id ? 'Save changes' : 'Create role'}
                  </Button>
                </div>
              </div>
            )}
          </Form>
        )}
      </Formik>
    </PageContainer>
  );
};

export default PlatformRoleFormPage;
