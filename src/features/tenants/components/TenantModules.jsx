import { Lock, Save, Undo2 } from 'lucide-react';
import clsx from 'clsx';
import { Button, Card, ErrorState, SkeletonCard } from '@/components/common';
import styles from './TenantDetails.module.css';

/** One permission row: label, key and an on/off switch (native checkbox, role=switch). */
const PermissionSwitch = ({ permission, on, onChange, disabled }) => {
  const id = `permission-${permission.key}`;
  const locked = permission.alwaysEnabled;
  return (
    <li className={clsx(styles.module, (locked || on) && styles.moduleOn)}>
      <div className={styles.moduleText}>
        <label htmlFor={id} className={styles.moduleName}>
          {permission.label}
          {locked && (
            <span className={styles.locked}>
              <Lock size={12} aria-hidden="true" /> Always on
            </span>
          )}
        </label>
        <p className={`${styles.moduleDescription} mono`} id={`${id}-description`}>
          {permission.key}
        </p>
      </div>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={locked || on}
        disabled={locked || disabled}
        aria-describedby={`${id}-description`}
        onChange={(event) => onChange(permission.key, event.target.checked)}
      />
    </li>
  );
};

/**
 * Module access: which organization permissions this tenant has, grouped into modules by the
 * API's catalogue. Changes are kept as a draft until saved; Administration is always on.
 * Turning one off removes it from every role and person in the organization on their next
 * request; turning it back on gives it back without editing the roles.
 */
const TenantModules = ({ catalogue, access, readOnly = false }) => {
  const { groups, loading, error, reload } = catalogue;
  const { draft, dirty, toggle, setMany, discard, save, saving } = access;

  if (error) return <ErrorState compact message={error.message} onRetry={reload} />;
  if (loading && groups.length === 0) return <SkeletonCard lines={6} />;

  const all = groups.flatMap((group) => group.permissions);
  const enabled = all.filter((item) => item.alwaysEnabled || draft.has(item.key)).length;

  return (
    <div className={styles.modules}>
      <p className={styles.modulesIntro}>
        Turning a permission off removes it from every role and person in this organization. Their
        roles keep it, so it comes back when you turn it on again.
        {readOnly && ' You can view module access; changing it needs “Module access: Edit”.'}
      </p>

      {groups.map((group) => {
        const editable = group.permissions.filter((item) => !item.alwaysEnabled);
        const keys = editable.map((item) => item.key);
        return (
          <Card
            key={group.key}
            title={group.label}
            subtitle={group.alwaysEnabled ? 'Always on for every organization' : undefined}
            actions={
              !readOnly &&
              keys.length > 0 && (
                <div className={styles.groupActions}>
                  <Button variant="ghost" size="sm" onClick={() => setMany(keys, true)}>
                    Enable all
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setMany(keys, false)}>
                    Disable all
                  </Button>
                </div>
              )
            }
          >
            <ul className={styles.moduleList} aria-label={group.label}>
              {group.permissions.map((permission) => (
                <PermissionSwitch
                  key={permission.key}
                  permission={permission}
                  on={draft.has(permission.key)}
                  onChange={toggle}
                  disabled={saving || readOnly}
                />
              ))}
            </ul>
          </Card>
        );
      })}

      <div className={clsx(styles.saveBar, dirty && styles.saveBarDirty)} aria-live="polite">
        <span>
          <strong>{enabled}</strong> of {all.length} permissions enabled
          {dirty && <span className={styles.unsaved}> · Unsaved changes</span>}
        </span>
        {!readOnly && (
          <div className={styles.saveActions}>
            <Button variant="outline" icon={Undo2} onClick={discard} disabled={!dirty || saving}>
              Discard
            </Button>
            <Button icon={Save} onClick={save} loading={saving} disabled={!dirty}>
              Save module access
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TenantModules;
