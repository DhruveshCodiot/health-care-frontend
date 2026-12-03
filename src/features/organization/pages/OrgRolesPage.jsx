import { Eye, KeyRound, Lock, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SkeletonCard,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { summarizeByGroup } from '../organizationHelpers';
import { useOrgAccess, useOrgPermissions, useOrgRoles } from '../organizationHooks';
import styles from '../components/Organization.module.css';

/** One role: what it is, how many people hold it and what it can do per module. */
const RoleCard = ({ role, groups, total, canManage, onDelete }) => {
  const editable = canManage && !role.locked;
  const granted = summarizeByGroup(groups, role.effectivePermissions);
  const sizes = Object.fromEntries(groups.map((group) => [group.key, group.permissions.length]));
  return (
    <Card className={styles.role}>
      <div className={styles.roleHead}>
        <span className={styles.roleIcon} aria-hidden="true">
          {role.locked ? <Lock size={18} /> : <ShieldCheck size={18} />}
        </span>
        <div className={styles.roleTitle}>
          <span className={styles.roleName}>
            {role.name}
            {role.isDefault && (
              <Badge size="sm" variant="primary">
                Default
              </Badge>
            )}
            {role.locked && (
              <Badge size="sm" variant="neutral">
                Locked
              </Badge>
            )}
          </span>
          <p className={styles.roleDescription}>{role.description || 'No description'}</p>
        </div>
      </div>

      <div className={styles.roleStats}>
        <span>
          <strong>
            {role.effectivePermissions.length}
            {total > 0 && ` / ${total}`}
          </strong>
          permissions
        </span>
        <span>
          <strong>{role.memberCount}</strong>
          {role.memberCount === 1 ? 'user' : 'users'}
        </span>
      </div>

      {granted.length > 0 && (
        <ul className={styles.roleGroups} aria-label={`${role.name} permissions by module`}>
          {granted.map((group) => (
            <li key={group.key}>
              <span>{group.label}</span>
              <span>
                {group.permissions.length} of {sizes[group.key]}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.roleActions}>
        <Button
          variant="outline"
          size="sm"
          icon={editable ? Pencil : Eye}
          to={buildPath(ROUTES.ORG_ROLE_DETAILS, { id: role.id })}
          aria-label={`${editable ? 'Edit' : 'View'} ${role.name}`}
        >
          {editable ? 'Edit permissions' : 'View permissions'}
        </Button>
        {canManage && !role.isDefault && !role.locked && (
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            onClick={() => onDelete(role)}
            aria-label={`Delete ${role.name}`}
          >
            Delete
          </Button>
        )}
      </div>
    </Card>
  );
};

/**
 * Organization roles: the default roles every organization starts with (Owner, Clinic Manager,
 * Doctor) with their default permissions, plus the roles the organization adds itself.
 */
const OrgRolesPage = () => {
  const { roles, loading, error, reload, deletion } = useOrgRoles();
  const { groups, catalogue } = useOrgPermissions();
  const { can } = useOrgAccess();
  const canManage = can(OP.ROLES_MANAGE);

  const defaults = roles.filter((role) => role.isDefault || role.locked);
  const custom = roles.filter((role) => !role.isDefault && !role.locked);
  const deleteTarget = deletion.target;

  const grid = (items, extra) => (
    <ul className={styles.roleGrid}>
      {items.map((role) => (
        <li key={role.id}>
          <RoleCard
            role={role}
            groups={groups}
            total={catalogue.length}
            canManage={canManage}
            onDelete={deletion.open}
          />
        </li>
      ))}
      {extra}
    </ul>
  );

  let content;
  if (error) {
    content = (
      <Card>
        <ErrorState title="Unable to load roles" message={error.message} onRetry={reload} />
      </Card>
    );
  } else if (loading) {
    content = (
      <div className="grid grid-3">
        <SkeletonCard lines={5} />
        <SkeletonCard lines={5} />
        <SkeletonCard lines={5} />
      </div>
    );
  } else {
    content = (
      <>
        <section className={styles.section} aria-labelledby="default-roles">
          <h2 id="default-roles" className={styles.sectionTitle}>
            Default roles
            <span>Created with your organization, with their default permissions</span>
          </h2>
          {defaults.length > 0 ? (
            grid(defaults)
          ) : (
            <Card>
              <EmptyState icon={KeyRound} title="No default roles" />
            </Card>
          )}
        </section>

        <section className={styles.section} aria-labelledby="custom-roles">
          <h2 id="custom-roles" className={styles.sectionTitle}>
            Your roles
            <span>Roles you add for your own teams</span>
          </h2>
          {grid(
            custom,
            canManage ? (
              <li key="new">
                <div className={styles.newRole}>
                  <span>
                    Need something different? Create a role and choose exactly what it can do.
                  </span>
                  <Button variant="outline" icon={Plus} to={ROUTES.ORG_ROLE_NEW}>
                    Add new role
                  </Button>
                </div>
              </li>
            ) : (
              custom.length === 0 && (
                <li key="none">
                  <div className={styles.newRole}>No roles have been added yet.</div>
                </li>
              )
            ),
          )}
        </section>
      </>
    );
  }

  return (
    <PageContainer
      title="Roles"
      subtitle="What each role can do in your organization. Give a role to a user to apply its permissions."
      actions={
        canManage && (
          <Button icon={Plus} to={ROUTES.ORG_ROLE_NEW}>
            New role
          </Button>
        )
      }
    >
      {content}

      <ConfirmDialog
        open={deletion.isOpen}
        title={`Delete ${deleteTarget?.name}?`}
        message={
          deleteTarget?.memberCount
            ? `${deleteTarget.memberCount} ${deleteTarget.memberCount === 1 ? 'user has' : 'users have'} this role. Give them another role first.`
            : 'The role is removed permanently.'
        }
        confirmLabel="Delete role"
        variant="danger"
        loading={deletion.busy}
        onConfirm={deletion.confirm}
        onCancel={deletion.close}
      />
    </PageContainer>
  );
};

export default OrgRolesPage;
