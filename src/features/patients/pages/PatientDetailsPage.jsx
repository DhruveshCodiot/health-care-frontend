import { useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarPlus,
  FileText,
  History,
  LayoutGrid,
  Pencil,
  Receipt,
  CalendarDays,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Skeleton,
  SkeletonCard,
  TabPanel,
  Tabs,
} from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useDeletePatient, usePatientDetails } from '../patientHooks';
import PatientProfileHeader from '../components/PatientProfileHeader';
import PatientAppointmentsTab from '../components/tabs/PatientAppointmentsTab';
import PatientBillingTab from '../components/tabs/PatientBillingTab';
import PatientDocumentsTab from '../components/tabs/PatientDocumentsTab';
import PatientHistoryTab from '../components/tabs/PatientHistoryTab';
import PatientOverviewTab from '../components/tabs/PatientOverviewTab';

const TAB_PREFIX = 'patient-details';
const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutGrid },
  { key: 'history', label: 'Medical History', icon: History },
  { key: 'appointments', label: 'Appointments', icon: CalendarDays },
  { key: 'billing', label: 'Billing', icon: Receipt },
  { key: 'documents', label: 'Documents', icon: FileText },
];
const TAB_KEYS = TABS.map((tab) => tab.key);

const HeaderSkeleton = () => (
  <Card>
    <div className="row" aria-busy="true" aria-label="Loading patient">
      <Skeleton circle height={88} />
      <div className="stack" style={{ flex: 1, gap: 10 }}>
        <Skeleton width="30%" height={22} />
        <Skeleton width="45%" />
        <Skeleton width="60%" />
      </div>
    </div>
  </Card>
);

const PatientDetailsPage = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = usePermission();
  const { patient, loading, error, notFound, reload } = usePatientDetails(id);
  const { remove, deleting } = useDeletePatient();
  const deleteDialog = useModal();

  const requestedTab = searchParams.get('tab');
  const activeTab = TAB_KEYS.includes(requestedTab) ? requestedTab : TAB_KEYS[0];
  const changeTab = useCallback(
    (tab) =>
      setSearchParams(
        (params) => {
          params.set('tab', tab);
          return params;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const canEdit = can(PERMISSIONS.PATIENTS_WRITE);
  const canDelete = can(PERMISSIONS.PATIENTS_DELETE);
  const canBook = can(PERMISSIONS.APPOINTMENTS_WRITE);

  const backButton = (
    <Button variant="ghost" icon={ArrowLeft} to={ROUTES.PATIENTS}>
      All patients
    </Button>
  );

  if (error) {
    return (
      <PageContainer title="Patient" actions={backButton}>
        <Card>
          <ErrorState
            title={notFound ? 'Patient not found' : 'Unable to load patient'}
            message={
              notFound
                ? 'This patient record may have been deleted or the link is incorrect.'
                : error.message
            }
            onRetry={notFound ? undefined : reload}
          />
        </Card>
      </PageContainer>
    );
  }

  if (loading || !patient) {
    return (
      <PageContainer title="Patient Details" actions={backButton}>
        <HeaderSkeleton />
        <div className="grid grid-2">
          <SkeletonCard lines={5} />
          <SkeletonCard lines={5} />
        </div>
      </PageContainer>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'history':
        return <PatientHistoryTab patientId={patient.id} />;
      case 'appointments':
        return <PatientAppointmentsTab patientId={patient.id} canBook={canBook} />;
      case 'billing':
        return <PatientBillingTab patientId={patient.id} />;
      case 'documents':
        return <PatientDocumentsTab patientId={patient.id} />;
      default:
        return <PatientOverviewTab patient={patient} />;
    }
  };

  return (
    <PageContainer title="Patient Details" documentTitle={patient.name} actions={backButton}>
      <PatientProfileHeader
        patient={patient}
        actions={
          <>
            {canBook && (
              <Button
                variant="outline"
                icon={CalendarPlus}
                to={`${ROUTES.APPOINTMENT_NEW}?patientId=${encodeURIComponent(patient.id)}`}
              >
                Book Appointment
              </Button>
            )}
            {canEdit && (
              <Button icon={Pencil} to={buildPath(ROUTES.PATIENT_EDIT, { id: patient.id })}>
                Edit
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                icon={Trash2}
                onClick={() => deleteDialog.open()}
                aria-label="Delete patient"
              >
                Delete
              </Button>
            )}
          </>
        }
      />

      <Tabs
        tabs={TABS}
        active={activeTab}
        onChange={changeTab}
        label="Patient record sections"
        idPrefix={TAB_PREFIX}
      />
      <TabPanel idPrefix={TAB_PREFIX} tabKey={activeTab}>
        {renderTab()}
      </TabPanel>

      <ConfirmDialog
        open={deleteDialog.isOpen}
        title={MESSAGES.CONFIRM_DELETE_TITLE('Patient')}
        message={`${patient.name}'s record will be permanently removed. ${MESSAGES.CONFIRM_DELETE_MESSAGE}`}
        loading={deleting}
        onConfirm={() => remove(patient.id)}
        onCancel={deleteDialog.close}
      />
    </PageContainer>
  );
};

export default PatientDetailsPage;
