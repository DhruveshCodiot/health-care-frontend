import { Plus } from 'lucide-react';
import { Button } from '@/components/common';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { usePermission } from '@/hooks/usePermission';
import DoctorsGrid from '@/features/doctors/components/DoctorsGrid';
import { useDepartmentDoctors } from '../departmentHooks';

/** Doctors tab: the department's physicians as cards, department head first. */
const DepartmentDoctorsTab = ({ department }) => {
  const { doctors, initialLoading, error, reload } = useDepartmentDoctors(department.id);
  const { can } = usePermission();

  return (
    <DoctorsGrid
      doctors={doctors}
      initialLoading={initialLoading}
      error={error}
      onRetry={reload}
      headIds={department.headDoctorId ? [department.headDoctorId] : []}
      skeletonCount={4}
      emptyTitle="No doctors assigned"
      emptyDescription={`${department.name} has no doctors yet.`}
      emptyAction={
        can(PERMISSIONS.DOCTORS_WRITE) ? (
          <Button icon={Plus} to={ROUTES.DOCTOR_NEW}>
            Add Doctor
          </Button>
        ) : null
      }
    />
  );
};

export default DepartmentDoctorsTab;
