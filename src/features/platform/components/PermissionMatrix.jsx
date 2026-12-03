import { useField } from 'formik';
import clsx from 'clsx';
import { Checkbox } from '@/components/common';
import {
  ALL_PLATFORM_PERMISSIONS,
  PLATFORM_ACTIONS,
  PLATFORM_MODULES,
  normalizePlatformPermissions,
  platformPermission,
} from '@/constants/platformPermissions';
import { setPermissionRow, togglePermission } from '../platformHelpers';
import styles from './Platform.module.css';

const EMPTY = Object.freeze([]);

/**
 * Permissions as a grid: one row per platform module, one column per action
 * (View, Create, Edit, Delete, Active / inactive). Bound to the Formik field `name`
 * (an array of 'module.action' strings). A dash marks actions a module doesn't have.
 *
 * With `basePermissions` (a staff member's role), those cells show ticked and locked and the
 * field holds only the extra permissions granted on top of them.
 */
const PermissionMatrix = ({
  name = 'permissions',
  readOnly = false,
  basePermissions = EMPTY,
  caption = 'Permissions for this role',
}) => {
  const [{ value = EMPTY }, meta, helpers] = useField(name);
  const base = new Set(basePermissions);
  // What the grid shows: the base (locked) plus the field's own permissions.
  const shown = normalizePlatformPermissions([...basePermissions, ...value]);
  const granted = new Set(shown);
  const set = (next) => {
    helpers.setValue(normalizePlatformPermissions(next).filter((item) => !base.has(item)));
    helpers.setTouched(true, false);
  };

  const all = shown.length === ALL_PLATFORM_PERMISSIONS.length;
  const error = meta.touched && meta.error;

  return (
    <div className={styles.matrixWrap}>
      <div className={styles.matrixScroll}>
        <table className={styles.matrix} aria-describedby={error ? `${name}-error` : undefined}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className={styles.matrixModule}>
                {readOnly ? (
                  'Module'
                ) : (
                  <Checkbox
                    label="Module"
                    aria-label="Select every permission"
                    checked={all}
                    indeterminate={!all && shown.length > base.size}
                    onChange={(event) => set(setPermissionRow(shown, null, event.target.checked))}
                  />
                )}
              </th>
              {PLATFORM_ACTIONS.map((action) => (
                <th key={action.key} scope="col">
                  {action.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLATFORM_MODULES.map((module) => {
              const rowKeys = module.actions.map((action) =>
                platformPermission(module.key, action),
              );
              const rowCount = rowKeys.filter((key) => granted.has(key)).length;
              const rowAll = rowCount === rowKeys.length;
              const rowLocked = rowKeys.every((key) => base.has(key));
              return (
                <tr key={module.key} className={clsx(rowCount > 0 && styles.matrixRowOn)}>
                  <th scope="row" className={styles.matrixModule}>
                    <div className={styles.matrixModuleCell}>
                      {!readOnly && (
                        <Checkbox
                          aria-label={`All ${module.label} permissions`}
                          checked={rowAll}
                          disabled={rowLocked}
                          indeterminate={!rowAll && rowCount > 0}
                          onChange={(event) =>
                            set(setPermissionRow(shown, module.key, event.target.checked))
                          }
                        />
                      )}
                      <span className={styles.stacked}>
                        <span className={styles.name}>{module.label}</span>
                        <span className={styles.metaWrap}>{module.description}</span>
                      </span>
                    </div>
                  </th>
                  {PLATFORM_ACTIONS.map((action) => {
                    if (!module.actions.includes(action.key)) {
                      return (
                        <td key={action.key} className={styles.matrixNa}>
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">Not available</span>
                        </td>
                      );
                    }
                    const key = platformPermission(module.key, action.key);
                    const on = granted.has(key);
                    const fromBase = base.has(key);
                    const extra = on && !fromBase && base.size > 0;
                    return (
                      <td key={action.key} className={clsx(extra && styles.matrixExtra)}>
                        {readOnly ? (
                          <span className={clsx(styles.tick, on && styles.tickOn)}>
                            <span aria-hidden="true">{on ? '✓' : '·'}</span>
                            <span className="sr-only">
                              {module.label} {action.label}: {on ? 'allowed' : 'not allowed'}
                            </span>
                          </span>
                        ) : (
                          <Checkbox
                            aria-label={`${module.label}: ${action.label}${fromBase ? ' (from role)' : ''}`}
                            title={fromBase ? 'Included in the role' : undefined}
                            checked={on}
                            disabled={fromBase}
                            onChange={(event) =>
                              set(
                                togglePermission(
                                  shown,
                                  module.key,
                                  action.key,
                                  event.target.checked,
                                ),
                              )
                            }
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error && (
        <p id={`${name}-error`} className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export default PermissionMatrix;
