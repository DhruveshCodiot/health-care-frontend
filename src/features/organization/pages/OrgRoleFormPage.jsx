import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Form, Formik } from 'formik';
import { ArrowLeft, Info, Lock, Save } from 'lucide-react';
import { Badge, Button, Card, ErrorState, SkeletonCard } from '@/components/common';
import { FormAlert, FormInput, FormTextarea } from '@/components/form';
import PageContainer from '@/components/layout/PageContainer';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import { ROUTES } from '@/constants/routes';
import platformStyles from '@/features/platform/components/Platform.module.css';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { orgRoleSchema } from '@/validations/organizationValidation';
import PermissionPicker from '../components/PermissionPicker';
import { summarizeByGroup } from '../organizationHelpers';
import { useOrgAccess, useOrgPermissions, useOrgRoleEditor } from '../organizationHooks';

/** Live summary of what the role grants, per module. */
const RoleSummary = ({ permissions, groups, total, role }) => {
  const granted = summarizeByGroup(groups, permissions);
  return (
    <Card title="Summary" className={platformStyles.summary}>
      <div className={platformStyles.stacked}>
        <span className={platformStyles.summaryCount}>
          {permissions.length}
          <span className={platformStyles.meta}> / {total} permissions</span>
        </span>
        {role && (
          <span className={platformStyles.meta}>
            {role.memberCount} {role.memberCount === 1 ? 'user has' : 'users have'} this role
          </span>
        )}
      </div>
      {granted.length > 0 ? (
        <ul className={platformStyles.summaryList} aria-label="Granted permissions">
          {granted.map((group) => (
            <li key={group.key}>
              <strong>{group.label}</strong>
              <span className={platformStyles.metaWrap}>
                {group.permissions.map((item) => item.label).join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={platformStyles.metaWrap}>Nothing selected yet.</p>
      )}
    </Card>
  );
};

/**
 * Organization role: create (`/admin/roles/new`) or open (`/admin/roles/:id`). Editable with
 * `roles.manage`; read-only otherwise and for the locked Owner role.
 */
const OrgRoleFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = useOrgAccess();
  const onSaved = useCallback(() => navigate(ROUTES.ORG_ROLES), [navigate]);
  const editor = useOrgRoleEditor(id, onSaved);
  const catalogue = useOrgPermissions();
  const { role } = editor;

  const back = (
    <Button variant="ghost" icon={ArrowLeft} to={ROUTES.ORG_ROLES}>
      Back to roles
    </Button>
  );

  const loadError = (id && editor.error) || catalogue.error;
  if (loadError) {
    const missing = Boolean(id) && editor.notFound;
    return (
      <PageContainer title="Role" actions={back}>
        <Card>
          <ErrorState
            title={missing ? 'Role not found' : 'Unable to load the role'}
            message={
              missing ? 'It may have been deleted or the link is incorrect.' : loadError.message
            }
            onRetry={
              missing
                ? undefined
                : () => {
                    if (id) editor.reload();
                    catalogue.reload();
                  }
            }
          />
        </Card>
      </PageContainer>
    );
  }

  if (editor.loading || catalogue.loading) {
    return (
      <PageContainer title="Role" actions={back}>
        <SkeletonCard lines={4} />
        <SkeletonCard lines={10} />
      </PageContainer>
    );
  }

  const editable = can(OP.ROLES_MANAGE) && !role?.locked;
  let subtitle = 'Name the role and choose what it can do';
  if (id) subtitle = role.description || (role.isDefault ? 'Default role' : 'Organization role');

  return (
    <PageContainer
      title={id ? role.name : 'New role'}
      documentTitle={id ? `${role.name} · Role` : 'New role'}
      subtitle={subtitle}
      actions={back}
    >
      <Formik
        key={role?.id ?? 'new'}
        initialValues={editor.initialValues}
        validationSchema={orgRoleSchema}
        onSubmit={editor.submit}
      >
        {({ values, isSubmitting, status, dirty }) => (
          <Form
            noValidate
            className={platformStyles.form}
            aria-label={id ? 'Edit role' : 'New role'}
          >
            {role?.locked && (
              <div className={platformStyles.notice} role="note">
                <Lock size={16} aria-hidden="true" />
                <span>
                  Owner is locked: it always has every permission your organization has and
                  can&apos;t be edited or deleted.
                </span>
              </div>
            )}
            {role?.isDefault && !role.locked && editable && (
              <div className={platformStyles.notice} role="note">
                <Info size={16} aria-hidden="true" />
                <span>
                  This is a default role. You can rename it and change its permissions, but it
                  can&apos;t be deleted. Changes apply to everyone who has it.
                </span>
              </div>
            )}
            {id && !role?.locked && !editable && (
              <div className={platformStyles.notice} role="note">
                <Info size={16} aria-hidden="true" />
                <span>
                  You can view this role. Changing it needs the “Create and edit roles” permission.
                </span>
              </div>
            )}

            <div className={platformStyles.layout}>
              <div className={platformStyles.sections}>
                <Card
                  title="Role details"
                  actions={
                    role?.isDefault && (
                      <Badge size="sm" variant="primary">
                        Default
                      </Badge>
                    )
                  }
                >
                  <fieldset disabled={!editable} className={`form-grid ${platformStyles.fieldset}`}>
                    <div className="span-2">
                      <FormInput
                        name="name"
                        label="Role name"
                        required
                        placeholder="e.g. Front Desk"
                      />
                    </div>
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
                  subtitle="Only permissions switched on for your organization are listed."
                >
                  <PermissionPicker
                    name="permissions"
                    groups={catalogue.groups}
                    readOnly={!editable}
                  />
                </Card>
              </div>

              <RoleSummary
                permissions={values.permissions}
                groups={catalogue.groups}
                total={catalogue.catalogue.length}
                role={role}
              />
            </div>

            {editable && (
              <div className={platformStyles.footer}>
                <FormAlert>{status?.error}</FormAlert>
                <div className="form-actions">
                  <Button variant="outline" to={ROUTES.ORG_ROLES} disabled={isSubmitting}>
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

export default OrgRoleFormPage;
