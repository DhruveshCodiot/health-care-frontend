import { useCallback, useMemo, useState } from 'react';
import { ChartColumn, ClipboardList, FlaskConical, Plus, RefreshCw, TestTube } from 'lucide-react';
import { Button, ConfirmDialog, TabPanel, Tabs } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PERMISSIONS } from '@/constants/permissions';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { noop } from '@/utils/helpers';
import { LAB_TABS } from '../laboratoryConstants';
import { useLabMutations, useLabSummary } from '../laboratoryHooks';
import LabOrderFormModal from '../components/LabOrderFormModal';
import LabOrderTable from '../components/LabOrderTable';
import LabReports from '../components/LabReports';
import LabResultDrawer from '../components/LabResultDrawer';
import LabResultModal from '../components/LabResultModal';
import LabStats from '../components/LabStats';
import LabTestCatalog from '../components/LabTestCatalog';

const TAB_ID = 'laboratory';

const LaboratoryPage = () => {
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.LABORATORY_WRITE);
  const [activeTab, setActiveTab] = useState(LAB_TABS.ORDERS);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  const {
    summary,
    loading: summaryLoading,
    error: summaryError,
    refresh: refreshSummary,
  } = useLabSummary(version);
  const { createOrder, startProcessing, submitResult, cancelOrder, pendingOrderId } =
    useLabMutations();

  const orderModal = useModal();
  const resultModal = useModal();
  const cancelDialog = useModal();
  const resultDrawer = useModal();

  const tabs = useMemo(
    () => [
      {
        key: LAB_TABS.ORDERS,
        label: 'Orders',
        icon: ClipboardList,
        count: summary ? summary.pending + summary.processing : undefined,
      },
      { key: LAB_TABS.TESTS, label: 'Lab Tests', icon: TestTube },
      { key: LAB_TABS.RESULTS, label: 'Results', icon: FlaskConical },
      { key: LAB_TABS.REPORTS, label: 'Reports', icon: ChartColumn },
    ],
    [summary],
  );

  const { open: openOrderModal } = orderModal;
  const openCreate = useCallback(() => openOrderModal(), [openOrderModal]);

  const handleCreate = async (values) => {
    await createOrder(values);
    reload();
  };

  const handleStart = async (order) => {
    await startProcessing(order);
    reload();
  };

  const handleResult = async (order, parameters, values) => {
    await submitResult(order, parameters, values);
    reload();
  };

  const handleCancel = async () => {
    try {
      await cancelOrder(cancelDialog.data);
      reload();
    } finally {
      cancelDialog.close();
    }
  };

  const orderTableProps = {
    version,
    canWrite,
    pendingOrderId,
    onView: resultDrawer.open,
    onStart: (order) => handleStart(order).catch(noop),
    onEnterResult: resultModal.open,
    onCancel: cancelDialog.open,
    onCreate: openCreate,
  };

  return (
    <PageContainer
      title="Laboratory"
      subtitle="Test orders, results and laboratory reporting"
      actions={
        <>
          <Button variant="outline" icon={RefreshCw} onClick={reload}>
            Refresh
          </Button>
          {canWrite && (
            <Button icon={Plus} onClick={openCreate}>
              New Lab Order
            </Button>
          )}
        </>
      }
    >
      <div className="stack">
        <LabStats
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
            label="Laboratory sections"
          />
        </div>

        <TabPanel idPrefix={TAB_ID} tabKey={activeTab}>
          {activeTab === LAB_TABS.ORDERS && <LabOrderTable mode="orders" {...orderTableProps} />}
          {activeTab === LAB_TABS.TESTS && <LabTestCatalog />}
          {activeTab === LAB_TABS.RESULTS && <LabOrderTable mode="results" {...orderTableProps} />}
          {activeTab === LAB_TABS.REPORTS && (
            <LabReports
              summary={summary}
              loading={summaryLoading}
              error={summaryError}
              onRetry={refreshSummary}
            />
          )}
        </TabPanel>
      </div>

      {orderModal.isOpen && (
        <LabOrderFormModal open onClose={orderModal.close} onSubmit={handleCreate} />
      )}
      {resultModal.isOpen && (
        <LabResultModal
          open
          order={resultModal.data}
          onClose={resultModal.close}
          onSubmit={handleResult}
        />
      )}
      {resultDrawer.isOpen && (
        <LabResultDrawer order={resultDrawer.data} onClose={resultDrawer.close} />
      )}
      <ConfirmDialog
        open={cancelDialog.isOpen}
        title="Cancel lab order?"
        message={
          cancelDialog.data
            ? `${cancelDialog.data.testName} for ${cancelDialog.data.patientName} (${cancelDialog.data.id}) will be cancelled. This action cannot be undone.`
            : undefined
        }
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        loading={Boolean(cancelDialog.data) && pendingOrderId === cancelDialog.data.id}
        onConfirm={() => handleCancel().catch(noop)}
        onCancel={cancelDialog.close}
      />
    </PageContainer>
  );
};

export default LaboratoryPage;
