import { useCallback } from 'react';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { Download, UserPlus } from 'lucide-react';
import { Button, ConfirmDialog } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useCareTeamOptions, usePatientList } from '../patientHooks';
import PatientFilters from '../components/PatientFilters';
import PatientQuickView from '../components/PatientQuickView';
import PatientsTable from '../components/PatientsTable';

const PatientsPage = () => {
  const navigate = useNavigate();
  const { can } = usePermission();
  const canCreate = can(PERMISSIONS.PATIENTS_WRITE);
  const canDelete = can(PERMISSIONS.PATIENTS_DELETE);
  const canBook = can(PERMISSIONS.APPOINTMENTS_WRITE);

  const list = usePatientList();
  const { query } = list;
  const { departmentOptions, loading: optionsLoading } = useCareTeamOptions();
  const quickView = useModal();
  const deleteDialog = useModal();

  const goToDetails = useCallback(
    (row) => navigate(buildPath(ROUTES.PATIENT_DETAILS, { id: row.id })),
    [navigate],
  );
  const goToEdit = useCallback(
    (row) => navigate(buildPath(ROUTES.PATIENT_EDIT, { id: row.id })),
    [navigate],
  );

  const confirmDelete = async () => {
    const ok = await list.removePatients(deleteDialog.data.ids);
    if (ok) deleteDialog.close();
  };

  const deleteCount = deleteDialog.data?.ids.length ?? 0;
  const deleteTitle =
    deleteCount > 1 ? `Delete ${deleteCount} patients?` : MESSAGES.CONFIRM_DELETE_TITLE('Patient');

  return (
    <PageContainer
      title="Patients"
      subtitle="Search, filter and manage patient records across all departments."
      actions={
        <>
          <Button
            variant="outline"
            icon={Download}
            onClick={list.exportAll}
            loading={list.exporting}
          >
            Export CSV
          </Button>
          {canCreate && (
            <Button icon={UserPlus} to={ROUTES.PATIENT_NEW}>
              Add Patient
            </Button>
          )}
        </>
      }
    >
      <PatientsTable
        patients={list.patients}
        meta={list.meta}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        query={query}
        toolbar={
          <PatientFilters
            filters={query.filters}
            onChange={query.setFilter}
            departmentOptions={departmentOptions}
            departmentsLoading={optionsLoading}
            canReset={query.hasActiveFilters}
            onReset={query.resetFilters}
          />
        }
        selectedIds={list.selectedIds}
        onSelectionChange={list.setSelectedIds}
        canEdit={canCreate}
        canDelete={canDelete}
        onRowClick={quickView.open}
        onView={goToDetails}
        onEdit={goToEdit}
        onDelete={(row) => deleteDialog.open({ ids: [row.id] })}
        onBulkExport={list.exportRows}
        onBulkDelete={(ids) => deleteDialog.open({ ids })}
        emptyState={
          query.hasActiveFilters
            ? {
                title: 'No patients found',
                description: 'No patients match your search or filters.',
              }
            : {
                title: 'No patients yet',
                description: 'Register your first patient to start tracking visits and care.',
                action: canCreate && (
                  <Button icon={UserPlus} to={ROUTES.PATIENT_NEW}>
                    Add Patient
                  </Button>
                ),
              }
        }
      />

      <PatientQuickView
        open={quickView.isOpen}
        patient={quickView.data}
        onClose={quickView.close}
        canEdit={canCreate}
        canBook={canBook}
      />

      <ConfirmDialog
        open={deleteDialog.isOpen}
        title={deleteTitle}
        message={MESSAGES.CONFIRM_DELETE_MESSAGE}
        confirmLabel="Delete"
        loading={list.deleting}
        onConfirm={confirmDelete}
        onCancel={deleteDialog.close}
      />
    </PageContainer>
  );
};

export default PatientsPage;
