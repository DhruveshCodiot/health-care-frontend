import { useRef, useState } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  KeyRound,
  Mail,
  Plus,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { Avatar, Badge, Button, Card } from '@/components/common';
import { FormAlert, FormInput } from '@/components/form';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES, buildPath } from '@/constants/routes';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import PasswordField from '@/features/auth/components/PasswordField';
import { useToast } from '@/hooks/useToast';
import { ACCOUNT_PASSWORD_MIN_LENGTH } from '@/validations/commonValidation';
import { tenantSchema } from '@/validations/tenantValidation';
import ClinicFields from '../components/ClinicFields';
import WorkspaceField from '../components/WorkspaceField';
import { MAX_CLINIC_LIMIT } from '../tenantConstants';
import {
  tenantInitialValues,
  toTenantPayload,
  withClinicLocation,
  workspacePath,
  workspaceUrl,
} from '../tenantHelpers';
import { useCreateTenant, useRoleTemplates, useWorkspaceAvailability } from '../tenantHooks';
import { generatePassword } from '@/utils/password';
import styles from './Tenants.module.css';

/** The roles every new organization starts with (Owner, Clinic Manager, Doctor). */
const DefaultRoles = ({ roles }) =>
  roles.length > 0 && (
    <li>
      <ShieldCheck size={16} aria-hidden="true" />
      <span>
        <strong>Default roles</strong>
        <span className={styles.roleChips}>
          {roles.map((role) => (
            <Badge key={role.code} size="sm" variant={role.locked ? 'primary' : 'neutral'}>
              {role.name}
            </Badge>
          ))}
        </span>
      </span>
    </li>
  );

/** Live summary of what will be created. */
const TenantPreview = ({ roleTemplates }) => {
  const { values } = useFormikContext();
  const location = [values.clinicCity, values.clinicState].filter(Boolean).join(', ');
  return (
    <Card framed title="Summary" subtitle="What will be created" className={styles.preview}>
      <div className={styles.previewOrg}>
        <Avatar name={values.organizationName || 'New tenant'} size="lg" />
        <div className={styles.stacked}>
          <strong>{values.organizationName || 'Organization name'}</strong>
          <span className={`${styles.meta} mono`}>
            {values.workspace ? workspacePath(values.workspace) : '/workspace'}
          </span>
        </div>
      </div>
      <ul className={styles.previewList}>
        <li>
          <UserRound size={16} aria-hidden="true" />
          <span>
            <strong>{values.adminName || 'Admin name'}</strong>
            <span className={styles.meta}>{values.adminEmail || 'work email'} · Owner</span>
          </span>
        </li>
        <li>
          <Stethoscope size={16} aria-hidden="true" />
          <span>
            <strong>{values.clinicName || 'First clinic'}</strong>
            <span className={styles.meta}>
              {location || 'City'} · 1 of {values.clinicLimit || 1}{' '}
              {Number(values.clinicLimit) === 1 ? 'clinic' : 'clinics'} allowed
            </span>
          </span>
        </li>
        <DefaultRoles roles={roleTemplates} />
      </ul>
      <p className={styles.previewNote}>
        The admin signs in at the workspace address with the temporary password, chooses their own
        password, sets up two-step verification and can then add their team.
      </p>
    </Card>
  );
};

const TenantForm = ({ onCancel, creating, roleTemplates }) => {
  const { values, status, setFieldValue } = useFormikContext();
  const availability = useWorkspaceAvailability(values.workspace);
  const toast = useToast();

  const fillPassword = async () => {
    const password = generatePassword();
    setFieldValue('adminPassword', password);
    setFieldValue('confirmPassword', password);
    try {
      await navigator.clipboard.writeText(password);
      toast.success('Strong password generated', 'Copied to the clipboard - share it securely.');
    } catch {
      toast.info('Strong password generated', 'Use the eye icon to view it before sharing.');
    }
  };

  return (
    <Form noValidate className={styles.form} aria-label="New tenant">
      <div className={styles.layout}>
        <div className={styles.sections}>
          <Card
            framed
            title="Organization"
            subtitle="The practice or hospital group and its unique workspace."
          >
            <div className="form-grid">
              <FormInput
                name="organizationName"
                label="Organization name"
                required
                icon={Building2}
                placeholder="e.g. Riverbend Physical Therapy"
                containerClassName="span-2"
              />
              <div className="span-2">
                <WorkspaceField availability={availability} />
              </div>
              <FormInput
                name="clinicLimit"
                type="number"
                label="Clinics allowed"
                required
                min={1}
                max={MAX_CLINIC_LIMIT}
                step={1}
                icon={Stethoscope}
                helperText="How many clinics this organization can run. Starts at 1; raise it any time."
              />
            </div>
          </Card>

          <Card
            framed
            title="Administrator account"
            subtitle="The organization's first owner. They manage users, clinics and settings."
          >
            <div className="form-grid">
              <FormInput
                name="adminName"
                label="Full name"
                required
                icon={UserRound}
                autoComplete="off"
                placeholder="e.g. Olivia Owner"
              />
              <FormInput
                name="adminEmail"
                type="email"
                label="Work email"
                required
                icon={Mail}
                autoComplete="off"
                placeholder="name@organization.com"
                helperText="Used to sign in. Must not already have an account."
              />
              <PasswordField
                name="adminPassword"
                label="Temporary password"
                required
                autoComplete="new-password"
                showStrength
                helperText={`At least ${ACCOUNT_PASSWORD_MIN_LENGTH} characters, without the admin's name or email. Valid for 7 days.`}
              />
              <PasswordField
                name="confirmPassword"
                label="Confirm password"
                required
                autoComplete="new-password"
              />
              <div className={`span-2 ${styles.passwordTools}`}>
                <Button variant="outline" size="sm" icon={KeyRound} onClick={fillPassword}>
                  Generate strong password
                </Button>
                <span className={styles.meta}>
                  They choose their own password at first sign-in.
                </span>
              </div>
            </div>
          </Card>

          <Card
            framed
            title="First clinic"
            subtitle="Where the organization sees patients. More clinics can be added later."
          >
            <ClinicFields />
          </Card>
        </div>

        <TenantPreview roleTemplates={roleTemplates} />
      </div>

      <div className={styles.footer}>
        <FormAlert>{status?.error}</FormAlert>
        <div className="form-actions">
          <Button variant="outline" onClick={onCancel} disabled={creating}>
            Cancel
          </Button>
          <Button
            type="submit"
            icon={Plus}
            loading={creating}
            disabled={availability.state === 'taken'}
          >
            Create Tenant
          </Button>
        </div>
      </div>
    </Form>
  );
};

/** Shown after creation: the details the platform team hands to the new admin. */
const TenantCreated = ({ tenant, onAnother }) => {
  const toast = useToast();
  const link = workspaceUrl(tenant.workspace);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Sign-in link copied', link);
    } catch {
      toast.info('Sign-in link', link);
    }
  };
  return (
    <Card framed className={styles.done}>
      <div className={styles.doneHeader}>
        <span className={styles.doneIcon} aria-hidden="true">
          <CheckCircle2 size={28} />
        </span>
        <div>
          <h2>{tenant.organizationName} is ready</h2>
          <p className={styles.meta}>
            Share the sign-in link and password with {tenant.adminName} through a secure channel.
          </p>
        </div>
      </div>
      <dl className={styles.doneList}>
        <div>
          <dt>Workspace</dt>
          <dd className="mono">{link}</dd>
        </div>
        <div>
          <dt>Administrator</dt>
          <dd>
            {tenant.adminName} · {tenant.adminEmail}
          </dd>
        </div>
        <div>
          <dt>First clinic</dt>
          <dd>
            {tenant.primaryClinicName} · {tenant.primaryClinicCity}
          </dd>
        </div>
        <div>
          <dt>First sign-in</dt>
          <dd>Chooses a new password (the temporary one is valid 7 days), then sets up MFA</dd>
        </div>
        {tenant.roles?.length > 0 && (
          <div>
            <dt>Roles created</dt>
            <dd>{tenant.roles.map((role) => role.name).join(', ')}</dd>
          </div>
        )}
      </dl>
      <div className="form-actions">
        <Button variant="outline" icon={Copy} onClick={copy}>
          Copy sign-in link
        </Button>
        <Button variant="outline" icon={Plus} onClick={onAnother}>
          Create another
        </Button>
        <Button variant="outline" to={ROUTES.TENANTS}>
          View all tenants
        </Button>
        <Button to={buildPath(ROUTES.TENANT_DETAILS, { id: tenant.id })}>Open tenant</Button>
      </div>
    </Card>
  );
};

/** Platform console: create an organization with its admin account and first clinic. */
const TenantCreatePage = () => {
  const { submit, creating } = useCreateTenant();
  const { templates: roleTemplates } = useRoleTemplates();
  const toast = useToast();
  const navigate = useNavigate();
  const [created, setCreated] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const initialValuesRef = useRef(tenantInitialValues());

  const handleSubmit = async (values, helpers) => {
    const payload = toTenantPayload(values);
    payload.clinic = await withClinicLocation(payload.clinic, values);
    const result = await submit(payload, helpers);
    if (!result) return;
    // What was created, with the form's values where the response leaves them out.
    const tenant = {
      ...result.tenant,
      id: result.tenant?.id ?? result.organizationId,
      organizationName: result.tenant?.organizationName || values.organizationName.trim(),
      workspace: result.tenant?.workspace || values.workspace.trim().toLowerCase(),
      adminName: result.tenant?.adminName || values.adminName.trim(),
      adminEmail: result.tenant?.adminEmail || values.adminEmail.trim().toLowerCase(),
      primaryClinicName: result.tenant?.primaryClinicName || values.clinicName.trim(),
      primaryClinicCity: result.tenant?.primaryClinicCity || values.clinicCity.trim(),
      roles: result.roles ?? [],
    };
    toast.success(
      'Tenant created',
      `${tenant.organizationName} · ${workspacePath(tenant.workspace)}`,
    );
    setCreated(tenant);
  };

  const startAnother = () => {
    initialValuesRef.current = tenantInitialValues();
    setCreated(null);
    setFormKey((key) => key + 1);
  };

  return (
    <PageContainer
      title="New Tenant"
      subtitle="Create an organization with its workspace, administrator account and first clinic."
      actions={
        <Button variant="ghost" icon={ArrowLeft} to={ROUTES.TENANTS}>
          Back to tenants
        </Button>
      }
    >
      {created ? (
        <TenantCreated tenant={created} onAnother={startAnother} />
      ) : (
        <Formik
          key={formKey}
          initialValues={initialValuesRef.current}
          validationSchema={tenantSchema}
          onSubmit={handleSubmit}
        >
          <TenantForm
            creating={creating}
            roleTemplates={roleTemplates}
            onCancel={() => navigate(ROUTES.TENANTS)}
          />
        </Formik>
      )}
    </PageContainer>
  );
};

export default TenantCreatePage;
