import { useState } from 'react';
import { Form, Formik, useFormikContext } from 'formik';
import { ChevronUp, KeyRound, Mail, Save, ShieldPlus } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/common';
import {
  FormAlert,
  FormImageUpload,
  FormInput,
  FormPhoneField,
  FormSelect,
} from '@/components/form';
import { FILE_FOLDERS } from '@/constants/files';
import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_ACTIONS,
  combinePlatformPermissions,
  platformPermission,
} from '@/constants/platformPermissions';
import PasswordField from '@/features/auth/components/PasswordField';
import { useToast } from '@/hooks/useToast';
import { generatePassword } from '@/utils/password';
import { ACCOUNT_PASSWORD_MIN_LENGTH } from '@/validations/commonValidation';
import {
  platformStaffCreateSchema,
  platformStaffEditSchema,
} from '@/validations/platformValidation';
import { STATUS, STATUS_OPTIONS } from '../platformConstants';
import { usePlatformAccess } from '../platformHooks';
import { summarizePermissions } from '../platformHelpers';
import PermissionMatrix from './PermissionMatrix';
import styles from './Platform.module.css';

const ACTION_LABELS = Object.fromEntries(PLATFORM_ACTIONS.map((item) => [item.key, item.label]));

/**
 * What this person can do: the selected role's permissions (blue) plus extra permissions
 * granted to them individually (green), with a grid to grant extras.
 */
const RoleAccess = ({ roles }) => {
  const { values } = useFormikContext();
  const role = roles.find((item) => item.id === values.roleId);
  const extras = values.extraPermissions ?? [];
  const [showGrid, setShowGrid] = useState(extras.length > 0);
  if (!role) return null;

  const fullRole = role.permissions.length === ALL_PLATFORM_PERMISSIONS.length;
  const fromRole = new Set(role.permissions);
  const effective = combinePlatformPermissions(role.permissions, extras);
  const modules = summarizePermissions(effective);

  return (
    <div className={`span-2 ${styles.rolePreview}`}>
      <div className={styles.accessHead} aria-live="polite">
        <strong>
          {role.name} can{extras.length > 0 ? `, plus ${extras.length} extra` : ''}:
        </strong>
        <span className={styles.meta}>
          {effective.length} of {ALL_PLATFORM_PERMISSIONS.length} permissions
        </span>
      </div>
      {modules.map((module) => (
        <div key={module.key} className={styles.chips}>
          <span className={styles.metaWrap}>{module.label}:</span>
          {module.actions.map((action) => {
            const extra = !fromRole.has(platformPermission(module.key, action));
            return (
              <Badge key={action} size="sm" variant={extra ? 'success' : 'primary'}>
                {extra ? `+ ${ACTION_LABELS[action]}` : ACTION_LABELS[action]}
              </Badge>
            );
          })}
        </div>
      ))}

      {fullRole ? (
        <span className={styles.metaWrap}>
          This role already has every permission, so there is nothing extra to grant.
        </span>
      ) : (
        <div className={styles.extras}>
          <Button
            variant="outline"
            size="sm"
            icon={showGrid ? ChevronUp : ShieldPlus}
            aria-expanded={showGrid}
            aria-controls="staff-extra-permissions"
            onClick={() => setShowGrid((open) => !open)}
          >
            {showGrid ? 'Hide extra permissions' : 'Grant extra permissions'}
          </Button>
          {showGrid && (
            <div id="staff-extra-permissions" className={styles.extrasGrid}>
              <p className={styles.metaWrap}>
                Locked ticks come from the {role.name} role. Tick anything else this person should
                also be able to do; it applies to them only, not to the role.
              </p>
              <PermissionMatrix
                name="extraPermissions"
                basePermissions={role.permissions}
                caption={`Extra permissions on top of ${role.name}`}
              />
            </div>
          )}
        </div>
      )}
    </div>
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
    <div className={`span-2 ${styles.passwordTools}`}>
      <Button variant="outline" size="sm" icon={KeyRound} onClick={fill}>
        Generate strong password
      </Button>
      <span className={styles.meta}>
        Valid for 7 days. They choose their own password at first sign-in, then set up MFA.
      </span>
    </div>
  );
};

/**
 * Add / edit a platform staff member. New staff get a role (active roles only), a status and
 * a temporary password; editing changes profile and role (status has its own action).
 */
const PlatformStaffFormModal = ({ form, roles, rolesLoading }) => {
  const { editing } = form;
  const title = editing ? 'Edit staff member' : 'Add staff member';
  const { isSuperAdmin } = usePlatformAccess();
  // Inactive roles can't be given out, but an existing holder keeps theirs in the list.
  // Only a super admin can give out (or take away) the Super Admin role.
  const holdsSystemRole = roles.some((role) => role.system && role.id === editing?.roleId);
  const roleOptions = roles
    .filter((role) => role.status === STATUS.ACTIVE || role.id === editing?.roleId)
    .filter((role) => !role.system || isSuperAdmin || role.id === editing?.roleId)
    .map((role) => ({
      value: role.id,
      label: role.status === STATUS.ACTIVE ? role.name : `${role.name} (inactive)`,
    }));

  return (
    <Modal
      open={form.isOpen}
      onClose={form.close}
      title={title}
      description={
        editing
          ? `Update ${editing.name}'s photo, details and role.`
          : 'They sign in to the platform console at /platform with this email.'
      }
      size="xl"
      closeOnOverlayClick={false}
    >
      <Formik
        key={editing?.id ?? 'new'}
        initialValues={form.initialValues}
        validationSchema={editing ? platformStaffEditSchema : platformStaffCreateSchema}
        onSubmit={form.submit}
      >
        {({ isSubmitting, status }) => (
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
                placeholder="name@flowehr.test"
              />
              <FormPhoneField name="phone" countryName="phoneCountryId" label="Phone" />
              <FormInput name="title" label="Job title" placeholder="e.g. Support engineer" />
              <FormSelect
                name="roleId"
                label="Role"
                required
                options={roleOptions}
                loading={rolesLoading}
                placeholder="Select role"
                disabled={editing?.owner || (holdsSystemRole && !isSuperAdmin)}
                helperText={
                  editing?.owner ? "The platform owner's role can't be changed." : undefined
                }
              />
              {!editing && (
                <FormSelect name="status" label="Status" required options={STATUS_OPTIONS} />
              )}
              <RoleAccess roles={roles} />

              {!editing && (
                <>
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
                </>
              )}
            </div>

            <div className={styles.modalFooter}>
              <FormAlert>{status?.error}</FormAlert>
              <div className="form-actions">
                <Button variant="outline" onClick={form.close} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button type="submit" icon={Save} loading={isSubmitting}>
                  {editing ? 'Save changes' : 'Add staff member'}
                </Button>
              </div>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

export default PlatformStaffFormModal;
