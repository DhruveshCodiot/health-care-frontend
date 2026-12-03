import {
  Lock,
  MapPin,
  Phone,
  Plus,
  SlidersHorizontal,
  Stethoscope,
  UsersRound,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ProgressBar,
  SkeletonCard,
} from '@/components/common';
import { PLATFORM_PERMISSIONS as PP } from '@/constants/platformPermissions';
import { usePlatformAccess } from '@/features/platform/platformHooks';
import { useTenantClinics } from '../tenantHooks';
import { AddClinicDialog, ClinicLimitDialog } from './ClinicDialogs';
import styles from './TenantDetails.module.css';

/** Clinics used vs allowed, with "Change limit" and "Add clinic". */
const ClinicUsage = ({ tenant, clinics }) => {
  const { clinicCount: used, clinicLimit: limit } = tenant;
  const { can } = usePlatformAccess();
  return (
    <Card className={styles.usage}>
      <div className={styles.usageText}>
        <span className={styles.usageTitle}>
          <strong>{used}</strong> of <strong>{limit}</strong> {limit === 1 ? 'clinic' : 'clinics'}{' '}
          used
        </span>
        <ProgressBar
          value={used}
          max={limit}
          variant={clinics.atLimit ? 'warning' : 'primary'}
          label="Clinic limit usage"
          className={styles.usageBar}
        />
        <span className={styles.meta}>
          {clinics.atLimit
            ? 'Limit reached. Raise the clinic limit to add another clinic.'
            : `${limit - used} more ${limit - used === 1 ? 'clinic' : 'clinics'} can be added.`}
        </span>
      </div>
      <div className={styles.usageActions}>
        {can(PP.CLINICS_EDIT) && (
          <Button
            variant="outline"
            icon={SlidersHorizontal}
            onClick={() => clinics.limitModal.open()}
          >
            Change limit
          </Button>
        )}
        {can(PP.CLINICS_CREATE) && (
          <Button
            icon={clinics.atLimit ? Lock : Plus}
            onClick={() => clinics.addModal.open()}
            disabled={clinics.atLimit}
            title={clinics.atLimit ? 'Clinic limit reached' : undefined}
          >
            Add clinic
          </Button>
        )}
      </div>
    </Card>
  );
};

/**
 * The tenant's clinic sites (primary first), the clinic limit and adding clinics within it.
 * `onTenantChange(updatedTenant)` receives the organization after a limit change;
 * `onClinicsChange()` runs after a clinic is added (reload the list and counts).
 */
const TenantClinics = ({ tenant, clinicList, onTenantChange, onClinicsChange }) => {
  const clinicsState = useTenantClinics(tenant, { onTenantChange, onClinicsChange });
  const { clinics, loading, error, reload } = clinicList;
  const sorted = [...clinics].sort(
    (a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)),
  );
  let content;
  if (error) content = <ErrorState compact message={error.message} onRetry={reload} />;
  else if (loading && clinics.length === 0) content = <SkeletonCard lines={4} />;
  return (
    <div className={styles.clinics}>
      <ClinicUsage tenant={tenant} clinics={clinicsState} />

      {content ??
        (clinics.length === 0 ? (
          <Card>
            <EmptyState icon={Stethoscope} title="No clinics yet" />
          </Card>
        ) : (
          <ul className={styles.clinicGrid} aria-label="Clinics">
            {sorted.map((clinic) => (
              <li key={clinic.id}>
                <Card className={styles.clinic}>
                  <div className={styles.clinicHead}>
                    <span className={styles.clinicIcon} aria-hidden="true">
                      <Stethoscope size={18} />
                    </span>
                    <div className={styles.stacked}>
                      <span className={styles.strong}>{clinic.name}</span>
                      <span className={`${styles.meta} mono`}>{clinic.code}</span>
                    </div>
                    {clinic.primary && (
                      <Badge variant="primary" size="sm">
                        Primary
                      </Badge>
                    )}
                    {clinic.status === 'inactive' && (
                      <Badge variant="neutral" size="sm">
                        Inactive
                      </Badge>
                    )}
                  </div>
                  <ul className={styles.clinicFacts}>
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
                        {clinic.userCount ?? 0} {clinic.userCount === 1 ? 'user' : 'users'}
                      </span>
                    </li>
                  </ul>
                </Card>
              </li>
            ))}
          </ul>
        ))}

      <AddClinicDialog
        open={clinicsState.addModal.isOpen}
        tenant={tenant}
        clinics={clinics}
        onClose={clinicsState.addModal.close}
        onSubmit={clinicsState.addClinic}
      />
      <ClinicLimitDialog
        open={clinicsState.limitModal.isOpen}
        tenant={tenant}
        onClose={clinicsState.limitModal.close}
        onSubmit={clinicsState.updateLimit}
      />
    </div>
  );
};

export default TenantClinics;
