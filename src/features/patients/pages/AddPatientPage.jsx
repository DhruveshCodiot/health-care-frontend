import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { ROUTES } from '@/constants/routes';
import { useCareTeamOptions, usePatientFormSubmit } from '../patientHooks';
import { EMPTY_PATIENT_VALUES } from '../patientUtils';
import PatientForm from '../components/PatientForm';

const AddPatientPage = () => {
  const navigate = useNavigate();
  const careTeam = useCareTeamOptions();
  const handleSubmit = usePatientFormSubmit();

  return (
    <PageContainer
      title="Add Patient"
      subtitle="Register a new patient. Fields marked * are required."
      actions={
        <Button variant="ghost" icon={ArrowLeft} to={ROUTES.PATIENTS}>
          Back to patients
        </Button>
      }
    >
      <PatientForm
        initialValues={EMPTY_PATIENT_VALUES}
        onSubmit={handleSubmit}
        onCancel={() => navigate(ROUTES.PATIENTS)}
        submitLabel="Create Patient"
        careTeam={careTeam}
      />
    </PageContainer>
  );
};

export default AddPatientPage;
