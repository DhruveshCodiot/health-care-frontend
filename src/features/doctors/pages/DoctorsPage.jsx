import { useCallback, useMemo } from 'react';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { Plus } from 'lucide-react';
import { Button, Card, ConfirmDialog, Pagination } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { ROUTES, buildPath } from '@/constants/routes';
import { formatNumber } from '@/utils/formatCurrency';
import { useDepartmentOptions } from '@/features/departments/departmentHooks';
import { useDoctorPermissions, useDoctorsDirectory } from '../doctorHooks';
import { DOCTOR_VIEW } from '../doctorConstants';
import DoctorFilters from '../components/DoctorFilters';
import DoctorsGrid from '../components/DoctorsGrid';
import DoctorsTable from '../components/DoctorsTable';

const DoctorsPage = () => {
  const navigate = useNavigate();
  const { canWrite, canDelete } = useDoctorPermissions();
  const { options: departmentOptions, loading: departmentsLoading } = useDepartmentOptions();
  const {
    doctors,
    meta,
    query,
    view,
    setView,
    initialLoading,
    refreshing,
    loading,
    error,
    reload,
    deletion,
  } = useDoctorsDirectory();

  const handleEdit = useCallback(
    (doctor) => navigate(buildPath(ROUTES.DOCTOR_EDIT, { id: doctor.id })),
    [navigate],
  );
  const { open: openDelete } = deletion.dialog;
  const onEdit = canWrite ? handleEdit : undefined;
  const onDelete = canDelete ? openDelete : undefined;

  const addButton = canWrite ? (
    <Button icon={Plus} to={ROUTES.DOCTOR_NEW}>
      Add Doctor
    </Button>
  ) : null;

  const emptyAction = query.hasActiveFilters ? (
    <Button variant="outline" onClick={query.resetFilters}>
      Clear filters
    </Button>
  ) : (
    addButton
  );

  const pagination = useMemo(
    () => ({ page: meta.page, limit: meta.limit, total: meta.total, totalPages: meta.totalPages }),
    [meta],
  );

  const subtitle = meta.total
    ? `${formatNumber(meta.total)} physicians across all departments`
    : 'Physicians, specialties and availability';

  return (
    <PageContainer title="Doctors" subtitle={subtitle} actions={addButton}>
      <Card>
        <DoctorFilters
          query={query}
          view={view}
          onViewChange={setView}
          departmentOptions={departmentOptions}
          departmentsLoading={departmentsLoading}
        />
      </Card>

      {view === DOCTOR_VIEW.GRID ? (
        <>
          <DoctorsGrid
            doctors={doctors}
            initialLoading={initialLoading}
            refreshing={refreshing}
            error={error}
            onRetry={reload}
            onEdit={onEdit}
            onDelete={onDelete}
            emptyAction={emptyAction}
          />
          {!error && meta.total > 0 && (
            <Card padding="none">
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                total={pagination.total}
                totalPages={pagination.totalPages}
                onPageChange={query.setPage}
                disabled={loading}
              />
            </Card>
          )}
        </>
      ) : (
        <DoctorsTable
          doctors={doctors}
          loading={loading}
          error={error}
          onRetry={reload}
          sort={query.sort}
          onSort={query.setSort}
          pagination={pagination}
          onPageChange={query.setPage}
          onEdit={onEdit}
          onDelete={onDelete}
          emptyAction={emptyAction}
        />
      )}

      <ConfirmDialog
        open={deletion.dialog.isOpen}
        title={MESSAGES.CONFIRM_DELETE_TITLE(deletion.target?.name ?? 'doctor')}
        message={`${MESSAGES.CONFIRM_DELETE_MESSAGE} Their schedule and profile will be removed.`}
        confirmLabel="Delete"
        loading={deletion.deleting}
        onConfirm={deletion.confirm}
        onCancel={deletion.dialog.close}
      />
    </PageContainer>
  );
};

export default DoctorsPage;
