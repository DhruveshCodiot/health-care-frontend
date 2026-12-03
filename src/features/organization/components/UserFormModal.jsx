import { Form, Formik, useFormikContext } from 'formik';
import { KeyRound, Mail, Save, UserPlus } from 'lucide-react';
import { Button, Modal } from '@/components/common';
import { FormAlert, FormImageUpload, FormInput, FormSelect } from '@/components/form';
import { FILE_FOLDERS } from '@/constants/files';
import PasswordField from '@/features/auth/components/PasswordField';
import platformStyles from '@/features/platform/components/Platform.module.css';
import { useToast } from '@/hooks/useToast';
import { generatePassword } from '@/utils/password';
import { ACCOUNT_PASSWORD_MIN_LENGTH } from '@/validations/commonValidation';
import { orgUserCreateSchema, orgUserEditSchema } from '@/validations/organizationValidation';
import { CREDENTIAL_OPTIONS } from '../organizationConstants';
import ClinicPicker from './ClinicPicker';
import PermissionPicker from './PermissionPicker';
import styles from './Organization.module.css';

/**
 * What this person can do: the chosen role's default permissions (ticked and locked) with
 * tick-boxes to grant extra permissions to this person only.
 */
const AccessSection = ({ roles, groups }) => {
  const { values } = useFormikContext();
  const role = roles.find((item) => item.id === values.roleId);
  const total = groups.reduce((sum, group) => sum + group.permissions.length, 0);

  if (!role) {
    return (
      <section className={styles.formSection} aria-label="Permissions">
        <div className={styles.formSectionHead}>
          <h3>Permissions</h3>
        </div>
        <p className={`${platformStyles.rolePreview} ${styles.hint}`}>
          Select a role to see its default permissions. You can then add extra permissions for this
          person.
        </p>
      </section>
    );
  }

  const base = role.effectivePermissions;
  const extras = (values.extraPermissions ?? []).filter((key) => !base.includes(key));
  const full = total > 0 && base.length >= total;

  return (
    <section className={styles.formSection} aria-label="Permissions">
      <div className={styles.formSectionHead} aria-live="polite">
        <h3>Permissions</h3>
        <span className={styles.groupCount}>
          {base.length} from {role.name}
          {extras.length > 0 ? ` + ${extras.length} extra` : ''} · {base.length + extras.length} of{' '}
          {total}
        </span>
      </div>
      <p className={styles.hint}>
        {full
          ? `${role.name} already has every permission, so there is nothing extra to add.`
          : `Locked ticks are ${role.name}'s defaults. Tick anything else this person should also be able to do - it applies to them only, not to the role.`}
      </p>
      <PermissionPicker name="extraPermissions" groups={groups} basePermissions={base} />
    </section>
  );
};

const PasswordTools = () => {
  const { setFieldValue } = useFormikContext();
  const toast = useToast();
  const fill = async () => {
    const password = generatePassword();
    setFieldValue('password', password);
    setFieldValue('confirmPassword', password);
    try {
      await navigator.clipboard.writeText(password);
      toast.success('Strong password generated', 'Copied to the clipboard - share it securely.');
    } catch {
      toast.info('Strong password generated', 'Use the eye icon to view it before sharing.');
    }
  };
  return (
    <div className={`span-2 ${platformStyles.passwordTools}`}>
      <Button variant="outline" size="sm" icon={KeyRound} onClick={fill}>
        Generate strong password
      </Button>
      <span className={platformStyles.meta}>
        Valid for 7 days. They choose their own password at first sign-in, then set up MFA.
      </span>
    </div>
  );
};

/**
 * Add a user (profile, role, extra permissions, clinics and a temporary password) or edit a
 * user's access. Nothing is pre-selected: the role and the clinics start blank.
 */
const UserFormModal = ({ form, roles, rolesLoading, groups, clinics, clinicsLoading }) => {
  const { editing } = form;
  const title = editing ? 'Edit user' : 'Add user';
  // Locked roles (Owner) can't be given out; an existing holder keeps theirs in the list.
  const roleOptions = roles
    .filter((role) => !role.locked || role.id === editing?.roleId)
    .map((role) => ({
      value: role.id,
      label: role.isDefault ? `${role.name} (default)` : role.name,
    }));

  return (
    <Modal
      open={form.isOpen}
      onClose={form.close}
      title={title}
      description={
        editing
          ? `Change ${editing.name}'s name, photo, role, extra permissions and clinics.`
          : 'They sign in to your workspace with this email and a temporary password.'
      }
      size="xl"
      closeOnOverlayClick={false}
    >
      <Formik
        key={editing?.id ?? 'new'}
        initialValues={form.initialValues}
        validationSchema={editing ? orgUserEditSchema : orgUserCreateSchema}
        onSubmit={form.submit}
      >
        {({ isSubmitting, status, setFieldValue }) => (
          <Form noValidate aria-label={title}>
            <div className={styles.imageField}>
              <FormImageUpload
                name="image"
                label="Photo"
                folder={FILE_FOLDERS.USER_AVATARS}
                shape="circle"
              />
            </div>
            <div className="form-grid">
              <FormInput
                name="name"
                label="Full name"
                required
                autoComplete="off"
                placeholder="e.g. Hannah Brooks"
              />
              <FormInput
                name="email"
                type="email"
                label="Work email"
                required
                icon={Mail}
                autoComplete="off"
                placeholder="name@clinic.com"
                disabled={Boolean(editing)}
              />
              <FormSelect
                name="roleId"
                label="Role"
                required
                options={roleOptions}
                loading={rolesLoading}
                placeholder="Select role"
                disabled={editing?.owner}
                helperText={
                  editing?.owner
                    ? "The owner's role can't be changed."
                    : 'The role sets the default permissions.'
                }
                onChange={(event) => {
                  // A different role has different defaults: start its extras from scratch.
                  setFieldValue('roleId', event.target.value);
                  setFieldValue('extraPermissions', []);
                }}
              />
              {!editing && (
                <FormSelect
                  name="credentialType"
                  label="Clinical credential"
                  options={CREDENTIAL_OPTIONS}
                />
              )}
            </div>

            <AccessSection roles={roles} groups={groups} />

            <section className={styles.formSection} aria-label="Clinics">
              <div className={styles.formSectionHead}>
                <h3>
                  Clinics <span aria-hidden="true">*</span>
                </h3>
              </div>
              <p className={styles.hint}>
                Choose every clinic this person works at. They only see patients and schedules for
                these clinics.
              </p>
              <ClinicPicker clinics={clinics} loading={clinicsLoading} />
            </section>

            {!editing && (
              <section className={styles.formSection} aria-label="First sign-in">
                <div className={styles.formSectionHead}>
                  <h3>First sign-in</h3>
                </div>
                <div className="form-grid">
                  <PasswordField
                    name="password"
                    label="Temporary password"
                    required
                    autoComplete="new-password"
                    showStrength
                    helperText={`At least ${ACCOUNT_PASSWORD_MIN_LENGTH} characters, without their name or email.`}
                  />
                  <PasswordField
                    name="confirmPassword"
                    label="Confirm password"
                    required
                    autoComplete="new-password"
                  />
                  <PasswordTools />
                </div>
              </section>
            )}

            <div className={platformStyles.modalFooter}>
              <FormAlert>{status?.error}</FormAlert>
              <div className="form-actions">
                <Button variant="outline" onClick={form.close} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" icon={editing ? Save : UserPlus} loading={isSubmitting}>
                  {editing ? 'Save changes' : 'Add user'}
                </Button>
              </div>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default UserFormModal;
