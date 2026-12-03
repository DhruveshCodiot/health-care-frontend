import { useEffect, useRef } from 'react';
import { useFormikContext } from 'formik';
import { AlertCircle, CheckCircle2, Globe, Loader2 } from 'lucide-react';
import { FormInput } from '@/components/form';
import { toWorkspaceSlug, workspaceUrl } from '../tenantHelpers';
import styles from '../pages/Tenants.module.css';

const STATUS_ICON = {
  checking: <Loader2 size={16} className={styles.spin} aria-hidden="true" />,
  available: <CheckCircle2 size={16} className={styles.ok} aria-hidden="true" />,
  taken: <AlertCircle size={16} className={styles.bad} aria-hidden="true" />,
  invalid: <AlertCircle size={16} className={styles.bad} aria-hidden="true" />,
};

/**
 * Workspace name (the tenant's URL segment). Follows the organization name until the user
 * edits it, then stays as typed. Shows the live availability result from `availability`.
 */
const WorkspaceField = ({ availability }) => {
  const { values, setFieldValue, touched } = useFormikContext();
  const editedRef = useRef(false);

  // Suggest a workspace from the organization name until it's edited by hand.
  useEffect(() => {
    if (editedRef.current) return;
    setFieldValue('workspace', toWorkspaceSlug(values.organizationName), false);
  }, [values.organizationName, setFieldValue]);

  const { state, message } = availability;
  const helper = (() => {
    if (state === 'checking') return 'Checking availability…';
    if (state === 'available') return `Available · ${workspaceUrl(values.workspace)}`;
    if (state === 'taken' || state === 'invalid') return message;
    if (state === 'error')
      return "Couldn't check availability right now - it's checked again on save.";
    return 'Lowercase letters, numbers and hyphens. This becomes the organization’s web address.';
  })();

  return (
    <div className={styles.workspaceField} data-state={state}>
      <FormInput
        name="workspace"
        label="Workspace name"
        required
        icon={Globe}
        autoComplete="off"
        spellCheck={false}
        placeholder="e.g. riverbend-pt"
        trailing={STATUS_ICON[state]}
        helperText={touched.workspace && state === 'invalid' ? undefined : helper}
        aria-describedby="workspace-status"
        onChange={(event) => {
          editedRef.current = true;
          setFieldValue('workspace', event.target.value.toLowerCase().replace(/\s+/g, '-'));
        }}
      />
      <p id="workspace-status" className="sr-only" aria-live="polite">
        {state === 'available' || state === 'taken' ? helper : ''}
      </p>
    </div>
  );
};

export default WorkspaceField;
