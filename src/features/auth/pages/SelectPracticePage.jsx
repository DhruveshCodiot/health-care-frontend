import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { ArrowLeft, Building2, Check } from 'lucide-react';
import Button from '@/components/common/Button';
import { FormAlert } from '@/components/form';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { API_ERRORS } from '@/services/api/apiErrors';
import AuthHeader from '../components/AuthHeader';
import styles from '../components/Auth.module.css';

/**
 * Practice picker: shown when the session has no selected organization. A single practice
 * is selected automatically.
 */
const SelectPracticePage = () => {
  useDocumentTitle('Choose a practice');
  const { organizations, selectOrganization, reloadSession, logout } = useAuth();
  const [selectedId, setSelectedId] = useState(organizations[0]?.id ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const autoSelectedRef = useRef(false);

  const choose = useCallback(
    async (organizationId) => {
      setSubmitting(true);
      setError(null);
      try {
        await selectOrganization(organizationId);
      } catch (selectError) {
        if (selectError.code === API_ERRORS.ORGANIZATION_ACCESS_DENIED) {
          setError('You no longer have access to that practice. Choose another.');
          await reloadSession().catch(() => {});
        } else {
          setError(selectError.message);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [selectOrganization, reloadSession],
  );

  useEffect(() => {
    if (organizations.length === 1 && !autoSelectedRef.current) {
      autoSelectedRef.current = true;
      choose(organizations[0].id);
    }
  }, [organizations, choose]);

  return (
    <>
      <span className={styles.mfaIcon} aria-hidden="true">
        <Building2 size={26} />
      </span>
      <AuthHeader
        title="Choose a practice"
        subtitle="You have access to more than one practice. You can switch later."
      />

      <fieldset className={styles.practices} disabled={submitting}>
        <legend className="sr-only">Practices</legend>
        {organizations.map((organization) => {
          const checked = organization.id === selectedId;
          return (
            <label
              key={organization.id}
              className={clsx(styles.method, checked && styles.methodCurrent)}
            >
              <input
                type="radio"
                name="organization"
                value={organization.id}
                checked={checked}
                onChange={() => setSelectedId(organization.id)}
                className="sr-only"
              />
              <span className={styles.methodIcon} aria-hidden="true">
                <Building2 size={18} />
              </span>
              <span className={styles.methodText}>
                <strong>{organization.name}</strong>
                <span>{organization.code}</span>
              </span>
              {checked && <Check size={18} aria-hidden="true" />}
            </label>
          );
        })}
      </fieldset>

      <div className={styles.form}>
        <FormAlert>{error}</FormAlert>
        <Button
          size="lg"
          fullWidth
          loading={submitting}
          disabled={!selectedId}
          onClick={() => choose(selectedId)}
        >
          Continue
        </Button>
        <button type="button" className={styles.backLink} onClick={logout}>
          <ArrowLeft size={16} aria-hidden="true" /> Sign out
        </button>
      </div>
    </>
  );
};

export default SelectPracticePage;
