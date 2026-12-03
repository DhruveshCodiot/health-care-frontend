import { useField } from 'formik';
import clsx from 'clsx';
import { Checkbox } from '@/components/common';
import platformStyles from '@/features/platform/components/Platform.module.css';
import styles from './Organization.module.css';

const EMPTY = Object.freeze([]);

/**
 * Organization permissions as tick-boxes, one block per module (the API's permission groups).
 * Bound to the Formik field `name` (an array of permission keys).
 *
 * With `basePermissions` (a user's role), those show ticked and locked ("From role") and the
 * field holds only the extra permissions granted on top of them (shown green).
 */
const PermissionPicker = ({
  name = 'permissions',
  groups = EMPTY,
  basePermissions = EMPTY,
  readOnly = false,
}) => {
  const [{ value = EMPTY }, meta, helpers] = useField(name);
  const base = new Set(basePermissions);
  const hasBase = base.size > 0;
  const granted = new Set([...basePermissions, ...value]);

  const setMany = (keys, on) => {
    const next = new Set(value);
    keys.filter((key) => !base.has(key)).forEach((key) => (on ? next.add(key) : next.delete(key)));
    helpers.setValue([...next]);
    helpers.setTouched(true, false);
  };

  const error = meta.touched && meta.error;

  return (
    <div className={styles.picker} aria-describedby={error ? `${name}-error` : undefined}>
      {groups.map((group) => {
        const keys = group.permissions.map((item) => item.key);
        const count = keys.filter((key) => granted.has(key)).length;
        const all = count === keys.length;
        const locked = keys.every((key) => base.has(key));
        return (
          <section key={group.key} className={styles.group} aria-label={group.label}>
            <div className={styles.groupHead}>
              {readOnly ? (
                <span>{group.label}</span>
              ) : (
                <Checkbox
                  label={group.label}
                  aria-label={`All ${group.label} permissions`}
                  checked={all}
                  disabled={locked}
                  indeterminate={!all && count > 0}
                  onChange={(event) => setMany(keys, event.target.checked)}
                />
              )}
              <span className={styles.groupCount}>
                {count} of {keys.length}
              </span>
            </div>
            <ul className={styles.permissions}>
              {group.permissions.map((permission) => {
                const on = granted.has(permission.key);
                const fromBase = base.has(permission.key);
                const extra = on && !fromBase && hasBase;
                let source = null;
                if (fromBase) source = 'From role';
                else if (extra) source = 'Extra';
                return (
                  <li
                    key={permission.key}
                    className={clsx(styles.permission, extra && styles.permissionExtra)}
                  >
                    {readOnly ? (
                      <span className={clsx(styles.permissionText, !on && styles.off)}>
                        <span className={clsx(styles.tick, on && styles.tickOn)} aria-hidden="true">
                          {on ? '✓' : '·'}
                        </span>
                        <span>
                          {permission.label}
                          <span className="sr-only">: {on ? 'allowed' : 'not allowed'}</span>
                        </span>
                      </span>
                    ) : (
                      <Checkbox
                        label={permission.label}
                        title={permission.key}
                        checked={on}
                        disabled={fromBase}
                        onChange={(event) => setMany([permission.key], event.target.checked)}
                      />
                    )}
                    {source && (
                      <span className={clsx(styles.source, extra && styles.sourceExtra)}>
                        {source}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {error && (
        <p id={`${name}-error`} className={platformStyles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default PermissionPicker;
