import { useCallback, useMemo, useState } from 'react';
import { CalendarX, ClipboardList, PackageMinus, Pill, Plus, RefreshCw, Truck } from 'lucide-react';
import { Button, ConfirmDialog, TabPanel, Tabs } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { INVENTORY_VIEW, MEDICINE_ENTITY, PHARMACY_TABS } from '../pharmacyConstants';
import { useMedicineMutations, usePharmacySummary, usePrescriptionActions } from '../pharmacyHooks';
import MedicineFormModal from '../components/MedicineFormModal';
import MedicineTable from '../components/MedicineTable';
import PharmacyStats from '../components/PharmacyStats';
import PrescriptionDrawer from '../components/PrescriptionDrawer';
import PrescriptionTable from '../components/PrescriptionTable';
import RestockModal from '../components/RestockModal';
import SupplierTable from '../components/SupplierTable';

const TAB_ID = 'pharmacy';

const MEDICINE_VIEWS = {
  [PHARMACY_TABS.INVENTORY]: INVENTORY_VIEW.ALL,
  [PHARMACY_TABS.LOW_STOCK]: INVENTORY_VIEW.LOW_STOCK,
  [PHARMACY_TABS.EXPIRED]: INVENTORY_VIEW.EXPIRED,
};

const PharmacyPage = () => {
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.PHARMACY_WRITE);
  const [activeTab, setActiveTab] = useState(PHARMACY_TABS.INVENTORY);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  const {
    summary,
    loading: summaryLoading,
    error: summaryError,
    refresh: refreshSummary,
  } = usePharmacySummary(version);
  const { save, remove, restock, removing } = useMedicineMutations();
  const { dispense, dispensingId } = usePrescriptionActions();

  const medicineModal = useModal();
  const restockModal = useModal();
  const deleteDialog = useModal();
  const dispenseDialog = useModal();
  const prescriptionDrawer = useModal();

  const tabs = useMemo(
    () => [
      {
        key: PHARMACY_TABS.INVENTORY,
        label: 'Medicines',
        icon: Pill,
        count: summary?.totalMedicines,
      },
      {
        key: PHARMACY_TABS.PRESCRIPTIONS,
        label: 'Prescriptions',
        icon: ClipboardList,
        count: summary?.pendingPrescriptions,
      },
      { key: PHARMACY_TABS.SUPPLIERS, label: 'Suppliers', icon: Truck },
      {
        key: PHARMACY_TABS.LOW_STOCK,
        label: 'Low Stock',
        icon: PackageMinus,
        count: summary?.lowStock,
      },
      { key: PHARMACY_TABS.EXPIRED, label: 'Expired', icon: CalendarX, count: summary?.expired },
    ],
    [summary],
  );

  const { open: openMedicineModal } = medicineModal;
  const openCreate = useCallback(() => openMedicineModal(null), [openMedicineModal]);

  const handleSave = async (medicine, values) => {
    await save(medicine, values);
    reload();
  };

  const handleRestock = async (medicine, values) => {
    await restock(medicine, values);
    reload();
  };

  const handleDelete = async () => {
    try {
      await remove(deleteDialog.data);
      deleteDialog.close();
      reload();
    } catch {
      // Error toast shown by useMedicineMutations; keep the dialog open so the user can retry or cancel.
    }
  };

  const handleDispense = async () => {
    const prescription = dispenseDialog.data;
    try {
      await dispense(prescription);
      dispenseDialog.close();
      prescriptionDrawer.close();
      reload();
    } catch {
      dispenseDialog.close();
    }
  };

  const medicineView = MEDICINE_VIEWS[activeTab];

  return (
    <PageContainer
      title="Pharmacy"
      subtitle="Medicine inventory, prescriptions and suppliers"
      actions={
        <>
          <Button variant="outline" icon={RefreshCw} onClick={reload}>
            Refresh
          </Button>
          {canWrite && (
            <Button icon={Plus} onClick={openCreate}>
              Add Medicine
            </Button>
          )}
        </>
      }
    >
      <div className="stack">
        <PharmacyStats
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
            label="Pharmacy sections"
          />
        </div>

        <TabPanel idPrefix={TAB_ID} tabKey={activeTab}>
          {medicineView !== undefined && (
            <MedicineTable
              key={activeTab}
              view={medicineView}
              version={version}
              canWrite={canWrite}
              onCreate={openCreate}
              onEdit={medicineModal.open}
              onRestock={restockModal.open}
              onDelete={deleteDialog.open}
            />
          )}
          {activeTab === PHARMACY_TABS.PRESCRIPTIONS && (
            <PrescriptionTable
              version={version}
              canWrite={canWrite}
              dispensingId={dispensingId}
              onView={prescriptionDrawer.open}
              onDispense={dispenseDialog.open}
            />
          )}
          {activeTab === PHARMACY_TABS.SUPPLIERS && <SupplierTable />}
        </TabPanel>
      </div>

      {medicineModal.isOpen && (
        <MedicineFormModal
          open
          medicine={medicineModal.data}
          onClose={medicineModal.close}
          onSubmit={handleSave}
        />
      )}
      {restockModal.isOpen && (
        <RestockModal
          open
          medicine={restockModal.data}
          onClose={restockModal.close}
          onSubmit={handleRestock}
        />
      )}
      {prescriptionDrawer.isOpen && (
        <PrescriptionDrawer
          prescription={prescriptionDrawer.data}
          onClose={prescriptionDrawer.close}
          canWrite={canWrite}
          dispensing={dispensingId === prescriptionDrawer.data.id}
          onDispense={dispenseDialog.open}
        />
      )}
      <ConfirmDialog
        open={deleteDialog.isOpen}
        title={MESSAGES.CONFIRM_DELETE_TITLE(MEDICINE_ENTITY)}
        message={
          deleteDialog.data
            ? `${deleteDialog.data.name} (${deleteDialog.data.strength}) will be removed from the formulary. ${MESSAGES.CONFIRM_DELETE_MESSAGE}`
            : MESSAGES.CONFIRM_DELETE_MESSAGE
        }
        confirmLabel="Delete"
        loading={removing}
        onConfirm={handleDelete}
        onCancel={deleteDialog.close}
      />
      <ConfirmDialog
        open={dispenseDialog.isOpen}
        variant="primary"
        title="Dispense prescription?"
        message={
          dispenseDialog.data
            ? `${dispenseDialog.data.itemsCount} item(s) for ${dispenseDialog.data.patientName} will be deducted from stock.`
            : undefined
        }
        confirmLabel="Dispense"
        loading={Boolean(dispensingId)}
        onConfirm={handleDispense}
        onCancel={dispenseDialog.close}
      />
    </PageContainer>
  );
};

export default PharmacyPage;
