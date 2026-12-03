import { useCallback, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PERMISSIONS } from '@/constants/permissions';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useAdmissionMutations } from '@/features/admissions/admissionHooks';
import AdmissionFormModal from '@/features/admissions/components/AdmissionFormModal';
import DischargeModal from '@/features/admissions/components/DischargeModal';
import TransferModal from '@/features/admissions/components/TransferModal';
import { useBedActions, useBedMap, useBedSummary } from '../bedHooks';
import { admissionFromBed } from '../bedUtils';
import BedDetailsDrawer from '../components/BedDetailsDrawer';
import BedMap from '../components/BedMap';
import BedStats from '../components/BedStats';
import WardOccupancy from '../components/WardOccupancy';

const BedsPage = () => {
  const { can } = usePermission();
  const canManageBeds = can(PERMISSIONS.BEDS_WRITE);
  const canAdmit = can(PERMISSIONS.ADMISSIONS_WRITE);

  const {
    summary,
    loading: summaryLoading,
    error: summaryError,
    refresh: refreshSummary,
  } = useBedSummary();
  const map = useBedMap();
  const { refresh: refreshMap, setFilter } = map;
  const { updateStatus, assign, pendingStatus } = useBedActions();
  const { discharge, transfer } = useAdmissionMutations();

  const drawer = useModal();
  const assignModal = useModal();
  const dischargeModal = useModal();
  const transferModal = useModal();
  const selectedBed = drawer.data;

  const departmentOptions = useMemo(
    () => (summary?.byWard ?? []).map((ward) => ({ value: ward.departmentId, label: ward.ward })),
    [summary?.byWard],
  );

  const refreshAll = useCallback(() => {
    refreshSummary();
    refreshMap();
  }, [refreshSummary, refreshMap]);

  /** Only one dialog at a time: the drawer closes while an action modal is open. */
  const switchToModal = (modal, payload) => {
    drawer.close();
    modal.open(payload);
  };

  const handleChangeStatus = async (status) => {
    try {
      const updated = await updateStatus(selectedBed, status);
      drawer.open(updated);
      refreshAll();
    } catch {
      // Toast already shown by useBedActions.
    }
  };

  const handleAssign = async (values) => {
    const result = await assign(assignModal.data, values);
    drawer.open(result.bed);
    refreshAll();
  };

  const handleDischarge = async (admission, values) => {
    await discharge(admission, values);
    refreshAll();
  };

  const handleTransfer = async (admission, values) => {
    await transfer(admission, values);
    refreshAll();
  };

  return (
    <PageContainer
      title="Bed Management"
      subtitle="Live bed availability and occupancy across inpatient wards"
      actions={
        <Button variant="outline" icon={RefreshCw} onClick={refreshAll}>
          Refresh
        </Button>
      }
    >
      <div className="stack">
        <BedStats
          summary={summary}
          loading={summaryLoading}
          error={summaryError}
          onRetry={refreshSummary}
        />
        <WardOccupancy
          wards={summary?.byWard}
          loading={summaryLoading}
          selectedDepartmentId={map.filters.departmentId}
          onSelect={(departmentId) => setFilter('departmentId', departmentId)}
        />
        <BedMap
          map={map}
          departmentOptions={departmentOptions}
          statusCounts={summary}
          selectedBedId={selectedBed?.id}
          onSelectBed={drawer.open}
        />
      </div>

      {drawer.isOpen && selectedBed && (
        <BedDetailsDrawer
          bed={selectedBed}
          onClose={drawer.close}
          canManageBeds={canManageBeds}
          canAdmit={canAdmit}
          pendingStatus={pendingStatus}
          onChangeStatus={handleChangeStatus}
          onAssign={() => switchToModal(assignModal, selectedBed)}
          onDischarge={() => switchToModal(dischargeModal, admissionFromBed(selectedBed))}
          onTransfer={() => switchToModal(transferModal, admissionFromBed(selectedBed))}
        />
      )}
      {assignModal.isOpen && (
        <AdmissionFormModal
          open
          bed={assignModal.data}
          onClose={assignModal.close}
          onSubmit={handleAssign}
        />
      )}
      {dischargeModal.isOpen && (
        <DischargeModal
          open
          admission={dischargeModal.data}
          onClose={dischargeModal.close}
          onSubmit={handleDischarge}
        />
      )}
      {transferModal.isOpen && (
        <TransferModal
          open
          admission={transferModal.data}
          onClose={transferModal.close}
          onSubmit={handleTransfer}
        />
      )}
    </PageContainer>
  );
};

export default BedsPage;
