import { Blocks, Stethoscope, UsersRound } from 'lucide-react';
import { Card, StatCard, StatusBadge } from '@/components/common';
import { formatDateTime, formatRelativeTime } from '@/utils/formatDate';
import { workspaceUrl } from '../tenantHelpers';
import styles from './TenantDetails.module.css';

const Fact = ({ label, children }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);

/** The data entered when the tenant was created, plus headline counts. */
const TenantOverview = ({ tenant, primaryClinic, onShowTab }) => {
  const primary = primaryClinic ?? {
    name: tenant.primaryClinicName,
    city: tenant.primaryClinicCity,
  };

  return (
    <div className={styles.overview}>
      <section className="grid grid-3" aria-label="Tenant summary">
        <button type="button" className={styles.statLink} onClick={() => onShowTab('clinics')}>
          <StatCard
            title="Clinics"
            value={`${tenant.clinicCount} / ${tenant.clinicLimit}`}
            description={
              tenant.clinicCount >= tenant.clinicLimit ? 'Limit reached' : 'Used / allowed'
            }
            icon={Stethoscope}
            tone="purple"
          />
        </button>
        <button type="button" className={styles.statLink} onClick={() => onShowTab('users')}>
          <StatCard title="Users" value={tenant.userCount} icon={UsersRound} tone="primary" />
        </button>
        <button type="button" className={styles.statLink} onClick={() => onShowTab('modules')}>
          <StatCard
            title="Permissions enabled"
            value={tenant.enabledPermissions.length}
            description="Module access"
            icon={Blocks}
            tone="success"
          />
        </button>
      </section>

      <div className="grid grid-2">
        <Card title="Organization">
          <dl className="detail-list">
            <Fact label="Name">{tenant.organizationName}</Fact>
            <Fact label="Workspace code">
              <span className="mono">{tenant.workspace}</span>
            </Fact>
            <Fact label="Workspace">
              <span className="mono">{workspaceUrl(tenant.workspace)}</span>
            </Fact>
            <Fact label="Status">
              <StatusBadge status={tenant.status} />
            </Fact>
            <Fact label="Created">{formatDateTime(tenant.createdAt)}</Fact>
            <Fact label="Last activity">
              {tenant.lastActiveAt ? formatRelativeTime(tenant.lastActiveAt) : 'No sign-ins yet'}
            </Fact>
          </dl>
        </Card>

        <Card title="Administrator">
          <dl className="detail-list">
            <Fact label="Name">{tenant.adminName}</Fact>
            <Fact label="Work email">{tenant.adminEmail}</Fact>
            <Fact label="Role">Owner</Fact>
            <Fact label="First sign-in">
              {tenant.ownerActivated === false
                ? 'Pending · will choose a new password, then set up MFA'
                : tenant.adminLastSignInAt
                  ? `Completed · last ${formatRelativeTime(tenant.adminLastSignInAt)}`
                  : 'Completed'}
            </Fact>
          </dl>
        </Card>

        {primary.name && (
          <Card title="Primary clinic" className={styles.wide}>
            <dl className="detail-list">
              <Fact label="Clinic">{primary.name}</Fact>
              <Fact label="Address">
                {[primary.address, primary.city, primary.state, primary.postalCode]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </Fact>
              {primaryClinic && <Fact label="Phone">{primary.phone || '—'}</Fact>}
            </dl>
          </Card>
        )}
      </div>
    </div>
  );
};

export default TenantOverview;
