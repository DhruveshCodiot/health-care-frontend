import { useState } from 'react';
import { Form, Formik } from 'formik';
import clsx from 'clsx';
import {
  CircleCheck,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  Save,
  Stethoscope,
  UsersRound,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ImageViewer,
  Modal,
  Select,
  SkeletonCard,
  StatusBadge,
} from '@/components/common';
import { FormAlert, FormImageUpload } from '@/components/form';
import { FILE_FOLDERS } from '@/constants/files';
import PageContainer from '@/components/layout/PageContainer';
import { ORG_PERMISSIONS as OP } from '@/constants/orgPermissions';
import platformStyles from '@/features/platform/components/Platform.module.css';
import ClinicFields from '@/features/tenants/components/ClinicFields';
import tenantStyles from '@/features/tenants/components/TenantDetails.module.css';
import { orgClinicSchema } from '@/validations/organizationValidation';
import { STATUS, STATUS_OPTIONS } from '../organizationConstants';
import { useOrgAccess, useOrgClinics } from '../organizationHooks';
import styles from '../components/Organization.module.css';

/** Add a clinic, or edit one (logo, name, address, phone, time zone). */
const ClinicFormModal = ({ form }) => {
  const { editing } = form;
  const title = editing ? 'Edit clinic' : 'Add clinic';
  return (
    <Modal
      open={form.isOpen}
      onClose={form.close}
      title={title}
      description={
        editing
          ? `Update ${editing.name}'s details.`
          : 'A new clinic starts active. Assign users to it from the Users page.'
      }
      size="lg"
      closeOnOverlayClick={false}
    >
      <Formik
        key={editing?.id ?? 'new'}
        initialValues={form.initialValues}
        validationSchema={orgClinicSchema}
        onSubmit={form.submit}
      >
        {({ isSubmitting, status, dirty }) => (
          <Form noValidate aria-label={title}>
            <div className={styles.imageField}>
              <FormImageUpload name="image" label="Clinic logo" folder={FILE_FOLDERS.ORG_LOGOS} />
            </div>
            <ClinicFields />
            <div className={platformStyles.modalFooter}>
              <FormAlert>{status?.error}</FormAlert>
              <div className="form-actions">
                <Button variant="outline" onClick={form.close} disabled={isSubmitting}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  icon={editing ? Save : Plus}
                  loading={isSubmitting}
                  disabled={Boolean(editing) && !dirty}
                >
                  {editing ? 'Save changes' : 'Add clinic'}
                </Button>
              </div>
            </div>
          </Form>
        )}
      </Formik>
    </Modal>
  );
};

const ClinicCard = ({ clinic, canManage, onEdit, onStatus }) => {
  const active = clinic.status !== STATUS.INACTIVE;
  return (
    <Card className={clsx(tenantStyles.clinic, !active && styles.clinicInactive)}>
      <div className={tenantStyles.clinicHead}>
        {clinic.imageUrl ? (
          <ImageViewer src={clinic.imageUrl} title={clinic.name} shape="square">
            <img className={styles.clinicLogo} src={clinic.imageUrl} alt="" loading="lazy" />
          </ImageViewer>
        ) : (
          <span className={tenantStyles.clinicIcon} aria-hidden="true">
            <Stethoscope size={18} />
          </span>
        )}
        <div className={tenantStyles.stacked}>
          <span className={tenantStyles.strong}>{clinic.name}</span>
          <span className={`${tenantStyles.meta} mono`}>{clinic.code}</span>
        </div>
        {clinic.primary && (
          <Badge variant="primary" size="sm">
            Primary
          </Badge>
        )}
        <StatusBadge status={active ? STATUS.ACTIVE : STATUS.INACTIVE} />
      </div>
      <ul className={tenantStyles.clinicFacts}>
        <li>
          <MapPin size={14} aria-hidden="true" />
          <span>
            {clinic.address || 'No address on file'}
            <br />
            {[clinic.city, [clinic.state, clinic.postalCode].filter(Boolean).join(' ')]
              .filter(Boolean)
              .join(', ')}
          </span>
        </li>
        <li>
          <Phone size={14} aria-hidden="true" />
          <span>{clinic.phone || 'No phone on file'}</span>
        </li>
        <li>
          <UsersRound size={14} aria-hidden="true" />
          <span>
            {clinic.userCount} {clinic.userCount === 1 ? 'user' : 'users'}
          </span>
        </li>
      </ul>
      {canManage && (
        <div className={styles.cardActions}>
          <Button
            variant="outline"
            size="sm"
            icon={Pencil}
            onClick={() => onEdit(clinic)}
            aria-label={`Edit ${clinic.name}`}
          >
            Edit
          </Button>
          {!clinic.primary && (
            <Button
              variant="ghost"
              size="sm"
              icon={active ? Power : CircleCheck}
              onClick={() => onStatus(clinic)}
              aria-label={`${active ? 'Deactivate' : 'Activate'} ${clinic.name}`}
            >
              {active ? 'Deactivate' : 'Activate'}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
};

/** Organization clinics: add, edit, and switch a clinic active or inactive. */
const OrgClinicsPage = () => {
  const { clinics, loading, error, reload, form, statusChange } = useOrgClinics();
  const { can } = useOrgAccess();
  const canManage = can(OP.ORG_MANAGE);
  const [status, setStatus] = useState('');

  const isActive = (clinic) => clinic.status !== STATUS.INACTIVE;
  const activeCount = clinics.filter(isActive).length;
  const shown = clinics
    .filter((clinic) => !status || (status === STATUS.ACTIVE) === isActive(clinic))
    .sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));

  const statusTarget = statusChange.target;
  const deactivating = statusTarget ? isActive(statusTarget) : false;

  let content;
  if (error) {
    content = (
      <Card>
        <ErrorState title="Unable to load clinics" message={error.message} onRetry={reload} />
      </Card>
    );
  } else if (loading) {
    content = (
      <div className="grid grid-3">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
      </div>
    );
  } else if (shown.length === 0) {
    content = (
      <Card>
        <EmptyState
          icon={Stethoscope}
          title={status ? `No ${status} clinics` : 'No clinics yet'}
          description={status ? 'Try another status.' : 'Add your first clinic to get started.'}
        />
      </Card>
    );
  } else {
    content = (
      <ul className={tenantStyles.clinicGrid} aria-label="Clinics">
        {shown.map((clinic) => (
          <li key={clinic.id}>
            <ClinicCard
              clinic={clinic}
              canManage={canManage}
              onEdit={form.openEdit}
              onStatus={statusChange.open}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <PageContainer
      title="Clinics"
      subtitle="The sites your organization runs. Users can only work at the clinics they are assigned to."
      actions={
        canManage && (
          <Button icon={Plus} onClick={form.openCreate}>
            Add clinic
          </Button>
        )
      }
    >
      <div className={styles.toolbar}>
        <span className={styles.toolbarText} aria-live="polite">
          {loading || error
            ? ' '
            : `${clinics.length} ${clinics.length === 1 ? 'clinic' : 'clinics'} · ${activeCount} active · ${clinics.length - activeCount} inactive`}
        </span>
        <Select
          label="Filter by status"
          hideLabel
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          options={STATUS_OPTIONS}
          placeholder="All statuses"
          containerClassName={platformStyles.filter}
        />
      </div>

      {content}

      <ClinicFormModal form={form} />

      <ConfirmDialog
        open={statusChange.isOpen}
        title={
          deactivating ? `Deactivate ${statusTarget?.name}?` : `Activate ${statusTarget?.name}?`
        }
        message={
          deactivating
            ? "The clinic can't be used for new work and can't be assigned to users until it is activated again. Its records are kept."
            : 'The clinic can be used again and assigned to users.'
        }
        confirmLabel={deactivating ? 'Deactivate clinic' : 'Activate clinic'}
        variant={deactivating ? 'danger' : 'primary'}
        loading={statusChange.busy}
        onConfirm={statusChange.confirm}
        onCancel={statusChange.close}
      />
    </PageContainer>
  );
};

export default OrgClinicsPage;
