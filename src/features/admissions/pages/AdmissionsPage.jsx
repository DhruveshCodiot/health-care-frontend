import { useCallback, useMemo, useState } from 'react';
import { ArrowRightLeft, BedDouble, LogOut, Plus, RefreshCw } from 'lucide-react';
import { Button, TabPanel, Tabs } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PERMISSIONS } from '@/constants/permissions';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { ADMISSION_TABS } from '../admissionConstants';
import { useAdmissionLookups, useAdmissionMutations, useAdmissionSummary } from '../admissionHooks';
import AdmissionDetailsDrawer from '../components/AdmissionDetailsDrawer';
import AdmissionFormModal from '../components/AdmissionFormModal';
import AdmissionStats from '../components/AdmissionStats';
import AdmissionTable from '../components/AdmissionTable';
import DischargeModal from '../components/DischargeModal';
import TransferModal from '../components/TransferModal';
import TransferTable from '../components/TransferTable';

const TAB_ID = 'admissions';

const AdmissionsPage = () => {
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.ADMISSIONS_WRITE);
  const [activeTab, setActiveTab] = useState(ADMISSION_TABS.ADMISSIONS);
  // Bumped after every mutation so the census and the visible list re-fetch.
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  const {
    summary,
    loading: summaryLoading,
    error: summaryError,
    refresh: refreshSummary,
  } = useAdmissionSummary(version);
  const { departments } = useAdmissionLookups();
  const { admit, discharge, transfer } = useAdmissionMutations();

  const createModal = useModal();
  const dischargeModal = useModal();
  const transferModal = useModal();
  const detailsDrawer = useModal();

  const tabs = useMemo(
    () => [
      {
        key: ADMISSION_TABS.ADMISSIONS,
        label: 'Admissions',
        icon: BedDouble,
        count: summary?.currentInpatients,
      },
      { key: ADMISSION_TABS.DISCHARGES, label: 'Discharges', icon: LogOut },
      { key: ADMISSION_TABS.TRANSFERS, label: 'Transfers', icon: ArrowRightLeft },
    ],
    [summary?.currentInpatients],
  );

  const { close: closeDetails } = detailsDrawer;
  const { open: openDischargeModal } = dischargeModal;
  const { open: openTransferModal } = transferModal;

  const openDischarge = useCallback(
    (admission) => {
      closeDetails();
      openDischargeModal(admission);
    },
    [closeDetails, openDischargeModal],
  );

  const openTransfer = useCallback(
    (admission) => {
      closeDetails();
      openTransferModal(admission);
    },
    [closeDetails, openTransferModal],
  );

  const handleAdmit = async (values) => {
    await admit(values);
    reload();
  };

  const handleDischarge = async (admission, values) => {
    await discharge(admission, values);
    reload();
  };

  const handleTransfer = async (admission, values) => {
    await transfer(admission, values);
    reload();
  };

  const tableProps = {
    departments,
    canWrite,
    version,
    onView: detailsDrawer.open,
    onDischarge: openDischarge,
    onTransfer: openTransfer,
    onCreate: () => createModal.open(),
  };

  return (
    <PageContainer
      title="Admissions"
      subtitle="Inpatient admissions, discharges and ward transfers"
      actions={
        <>
          <Button variant="outline" icon={RefreshCw} onClick={reload}>
            Refresh
          </Button>
          {canWrite && (
            <Button icon={Plus} onClick={() => createModal.open()}>
              New Admission
            </Button>
          )}
        </>
      }
    >
      <div className="stack">
        <AdmissionStats
          summary={summary}
          loading={summaryLoading}
          error={summaryError}
          onRetry={refreshSummary}
        />

        <div>
          <Tabs
            tabs={tabs}
            active={activeTab}
            onChange={setActiveTab}
            idPrefix={TAB_ID}
            label="Admission views"
          />
        </div>

        <TabPanel idPrefix={TAB_ID} tabKey={activeTab}>
          {activeTab === ADMISSION_TABS.ADMISSIONS && (
            <AdmissionTable mode="admissions" {...tableProps} />
          )}
          {activeTab === ADMISSION_TABS.DISCHARGES && (
            <AdmissionTable mode="discharges" {...tableProps} />
          )}
          {activeTab === ADMISSION_TABS.TRANSFERS && (
            <TransferTable departments={departments} version={version} />
          )}
        </TabPanel>
      </div>

      {createModal.isOpen && (
        <AdmissionFormModal open onClose={createModal.close} onSubmit={handleAdmit} />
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
      {detailsDrawer.isOpen && (
        <AdmissionDetailsDrawer
          admission={detailsDrawer.data}
          onClose={detailsDrawer.close}
          canWrite={canWrite}
          onDischarge={openDischarge}
          onTransfer={openTransfer}
        />
      )}
    </PageContainer>
  );
};

export default AdmissionsPage;
