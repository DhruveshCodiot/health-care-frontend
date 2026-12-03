import { useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, ErrorState, SkeletonCard } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES } from '@/constants/routes';
import { useDepartmentOptions } from '@/features/departments/departmentHooks';
import { useDoctorForm } from '../doctorHooks';
import DoctorForm from '../components/DoctorForm';

/** Add doctor (`/doctors/new`) and edit doctor (`/doctors/:id/edit`). */
const DoctorFormPage = () => {
  const { id } = useParams();
  const { isEdit, doctor, initialValues, loading, error, reload, handleSubmit, cancel } =
    useDoctorForm(id);
  const { options: departmentOptions, loading: departmentsLoading } = useDepartmentOptions();

  const title = isEdit ? 'Edit Doctor' : 'Add Doctor';
  const subtitle = isEdit
    ? doctor
      ? `Update ${doctor.name}'s profile, availability and consultation details.`
      : 'Loading doctor profile…'
    : 'Register a new physician and set their weekly consulting hours.';

  const renderContent = () => {
    if (loading) {
      return (
        <div className="stack" aria-busy="true" aria-label="Loading doctor">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={5} />
          <SkeletonCard lines={6} />
        </div>
      );
    }
    if (error) {
      return (
        <ErrorState
          title="Unable to load doctor"
          message={error.message}
          onRetry={reload}
          action={
            <Button variant="ghost" size="sm" to={ROUTES.DOCTORS}>
              Back to doctors
            </Button>
          }
        />
      );
    }
    return (
      <DoctorForm
        key={doctor?.id ?? 'new'}
        initialValues={initialValues}
        onSubmit={handleSubmit}
        onCancel={cancel}
        submitLabel={isEdit ? 'Save changes' : 'Create doctor'}
        departmentOptions={departmentOptions}
        departmentsLoading={departmentsLoading}
      />
    );
  };

  return (
    <PageContainer
      title={title}
      subtitle={subtitle}
      actions={
        <Button variant="ghost" icon={ArrowLeft} onClick={cancel}>
          Back
        </Button>
      }
    >
      {renderContent()}
    </PageContainer>
  );
};

export default DoctorFormPage;
