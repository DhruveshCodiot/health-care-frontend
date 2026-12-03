import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { ArrowLeft } from 'lucide-react';
import { Button, Card, ErrorState } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES, buildPath } from '@/constants/routes';
import { useCareTeamOptions, usePatientDetails, usePatientFormSubmit } from '../patientHooks';
import { toPatientFormValues } from '../patientUtils';
import FormSkeleton from '../components/FormSkeleton';
import PatientForm from '../components/PatientForm';

const EditPatientPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { patient, loading, error, notFound, reload } = usePatientDetails(id);
  const careTeam = useCareTeamOptions();
  const handleSubmit = usePatientFormSubmit(id);
  const initialValues = useMemo(() => toPatientFormValues(patient), [patient]);
  const detailsPath = buildPath(ROUTES.PATIENT_DETAILS, { id });

  const renderContent = () => {
    if (error) {
      return (
        <Card>
          <ErrorState
            title={notFound ? 'Patient not found' : 'Unable to load patient'}
            message={
              notFound
                ? 'This patient record may have been deleted or the link is incorrect.'
                : error.message
            }
            onRetry={notFound ? undefined : reload}
            action={
              <Button variant="ghost" size="sm" to={ROUTES.PATIENTS}>
                Back to patients
              </Button>
            }
          />
        </Card>
      );
    }
    if (loading || !patient) return <FormSkeleton sections={3} />;
    return (
      <PatientForm
        initialValues={initialValues}
        onSubmit={handleSubmit}
        onCancel={() => navigate(detailsPath)}
        submitLabel="Save Changes"
        careTeam={careTeam}
        requireChanges
      />
    );
  };

  return (
    <PageContainer
      title={patient ? `Edit ${patient.name}` : 'Edit Patient'}
      documentTitle="Edit Patient"
      subtitle={patient ? `Patient ID ${patient.id}` : undefined}
      actions={
        <Button variant="ghost" icon={ArrowLeft} to={detailsPath}>
          Back to profile
        </Button>
      }
    >
      {renderContent()}
    </PageContainer>
  );
};

export default EditPatientPage;
