import { useCallback, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Link2, ShieldCheck } from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  SkeletonCard,
  StatusBadge,
  Tabs,
  TabPanel,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import { ROUTES } from '@/constants/routes';
import TenantEmailSettings from '@/features/emailSettings/components/TenantEmailSettings';
import { usePlatformAccess } from '@/features/platform/platformHooks';
import { useApi } from '@/hooks/useApi';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { normalizeError } from '@/utils/error';
import { noop } from '@/utils/helpers';
import TenantClinics from '../components/TenantClinics';
import TenantModules from '../components/TenantModules';
import TenantOverview from '../components/TenantOverview';
import TenantUsers from '../components/TenantUsers';
import { TENANT_STATUS } from '../tenantConstants';
import { workspacePath, workspaceUrl } from '../tenantHelpers';
import {
  usePermissionCatalogue,
  useTenantClinicList,
  useTenantDetails,
  useTenantPermissions,
} from '../tenantHooks';
import { tenantService } from '../tenantService';
import styles from '../components/TenantDetails.module.css';

const TAB_PREFIX = 'tenant';

/** Platform console: one tenant - overview, clinics, users, module access and e-mail. */
const TenantDetailsPage = () => {
  const { id } = useParams();
  const toast = useToast();
  const { tenant, loading, error, notFound, reload, setTenant } = useTenantDetails(id);
  const { can } = usePlatformAccess();
  const [tab, setTab] = useState('overview');
  const statusModal = useModal();
  const statusApi = useApi(tenantService.updateStatus);
  const clinicList = useTenantClinicList(id, { enabled: can(PP.CLINICS_VIEW) });
  const catalogue = usePermissionCatalogue({ enabled: can(PP.MODULES_VIEW) });
  const applyTenant = useCallback((updated) => updated && setTenant(updated), [setTenant]);
  const access = useTenantPermissions(tenant, catalogue.catalogue, applyTenant);

  // Refresh counts (clinics used, users) without the page-level loading state.
  const refreshTenant = useCallback(
    () =>
      tenantService
        .getById(id)
        .then((response) => applyTenant(response?.data))
        .catch(noop),
    [id, applyTenant],
  );
  const { reload: reloadClinics } = clinicList;
  const onClinicsChange = useCallback(() => {
    reloadClinics();
    refreshTenant();
  }, [reloadClinics, refreshTenant]);

  const copyLink = async () => {
    const link = workspaceUrl(tenant.workspace);
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Workspace link copied', link);
    } catch {
      toast.info('Workspace link', link);
    }
  };

  const suspended = tenant?.status === TENANT_STATUS.SUSPENDED;
  const changeStatus = async () => {
    const next = suspended ? TENANT_STATUS.ACTIVE : TENANT_STATUS.SUSPENDED;
    try {
      const response = await statusApi.execute(tenant.id, next);
      setTenant(response?.data ?? { ...tenant, status: next });
      toast.success(suspended ? 'Tenant reactivated' : 'Tenant suspended', tenant.organizationName);
      statusModal.close();
    } catch (statusError) {
      toast.error('Unable to change tenant status', normalizeError(statusError).message);
    }
  };

  const back = (
    <Button variant="ghost" icon={ArrowLeft} to={ROUTES.TENANTS}>
      Back to tenants
    </Button>
  );

  if (error) {
    return (
      <PageContainer title="Tenant" actions={back}>
        <Card>
          <ErrorState
            title={notFound ? 'Tenant not found' : 'Unable to load tenant'}
            message={
              notFound ? 'It may have been removed or the link is incorrect.' : error.message
            }
            onRetry={notFound ? undefined : reload}
          />
        </Card>
      </PageContainer>
    );
  }

  if (loading || !tenant) {
    return (
      <PageContainer title="Tenant" actions={back}>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={8} />
      </PageContainer>
    );
  }

  const primaryClinic = clinicList.clinics.find((clinic) => clinic.primary) ?? null;
  // Clinics and Modules tabs follow the platform role's permissions.
  const tabs = [
    { key: 'overview', label: 'Overview' },
    can(PP.CLINICS_VIEW) && {
      key: 'clinics',
      label: 'Clinics',
      count: `${tenant.clinicCount}/${tenant.clinicLimit}`,
    },
    { key: 'users', label: 'Users', count: tenant.userCount },
    can(PP.MODULES_VIEW) && {
      key: 'modules',
      label: 'Module access',
      count: tenant.enabledPermissions.length || undefined,
    },
    { key: 'email', label: 'Email configuration' },
  ].filter(Boolean);
  const showTab = (key) => {
    if (tabs.some((item) => item.key === key)) setTab(key);
  };

  return (
    <PageContainer
      title={tenant.organizationName}
      documentTitle={`${tenant.organizationName} · Tenant`}
      subtitle={`Workspace /${tenant.workspace} · owner ${tenant.adminName || 'not set'}`}
      actions={back}
    >
      <Card className={styles.header}>
        <div className={styles.headerMain}>
          <Avatar name={tenant.organizationName} size="lg" />
          <div className={styles.stacked}>
            <div className={styles.headerTitle}>
              <span className={`${styles.workspace} mono`}>{workspacePath(tenant.workspace)}</span>
              <StatusBadge status={tenant.status} />
            </div>
            <span className={styles.meta}>
              Administrator: {tenant.adminName} · {tenant.adminEmail}
            </span>
          </div>
        </div>
        <div className={styles.headerActions}>
          <Button variant="outline" icon={Link2} onClick={copyLink}>
            Copy link
          </Button>
          {can(PP.TENANTS_STATUS) &&
            (suspended ? (
              <Button variant="outline" icon={ShieldCheck} onClick={() => statusModal.open(tenant)}>
                Reactivate
              </Button>
            ) : (
              <Button variant="outline" icon={Ban} onClick={() => statusModal.open(tenant)}>
                Suspend
              </Button>
            ))}
        </div>
      </Card>

      <Tabs
        tabs={tabs}
        active={tab}
        onChange={setTab}
        idPrefix={TAB_PREFIX}
        label="Tenant sections"
      />

      <TabPanel idPrefix={TAB_PREFIX} tabKey={tab}>
        {tab === 'overview' && (
          <TenantOverview tenant={tenant} primaryClinic={primaryClinic} onShowTab={showTab} />
        )}
        {tab === 'clinics' && can(PP.CLINICS_VIEW) && (
          <TenantClinics
            tenant={tenant}
            clinicList={clinicList}
            onTenantChange={applyTenant}
            onClinicsChange={onClinicsChange}
          />
        )}
        {tab === 'users' && <TenantUsers tenant={tenant} clinics={clinicList.clinics} />}
        {tab === 'modules' && can(PP.MODULES_VIEW) && (
          <TenantModules catalogue={catalogue} access={access} readOnly={!can(PP.MODULES_EDIT)} />
        )}
        {tab === 'email' && (
          <TenantEmailSettings
            tenant={tenant}
            readOnly={!can(PP.TENANTS_EDIT)}
            canOpenPlatform={can(PP.TENANTS_VIEW)}
          />
        )}
      </TabPanel>

      <ConfirmDialog
        open={statusModal.isOpen}
        title={
          suspended
            ? `Reactivate ${tenant.organizationName}?`
            : `Suspend ${tenant.organizationName}?`
        }
        message={
          suspended
            ? 'Members of this organization can sign in again.'
            : 'Everyone in this organization is signed out and cannot sign in until it is reactivated. Their data is kept.'
        }
        confirmLabel={suspended ? 'Reactivate' : 'Suspend tenant'}
        variant={suspended ? 'primary' : 'danger'}
        loading={statusApi.loading}
        onConfirm={changeStatus}
        onCancel={statusModal.close}
      />
    </PageContainer>
  );
};

export default TenantDetailsPage;
