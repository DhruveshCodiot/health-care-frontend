import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CreditCard, Download, Eye, FileText, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button, Card, ConfirmDialog, DataTable } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { MESSAGES } from '@/constants/messages';
import { PERMISSIONS } from '@/constants/permissions';
import { INVOICE_STATUS, toStatusOptions } from '@/constants/status';
import { useListQuery } from '@/hooks/useListQuery';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm } from '@/utils/error';
import { exportToCsv } from '@/utils/helpers';
import { BILLING_MESSAGES, INVOICE_ACTION_PARAM, INVOICE_CREATE_ACTION } from '../billingConstants';
import { useBillingLookups, useInvoices, useRowSelection } from '../billingHooks';
import {
  INVOICE_CSV_COLUMNS,
  applyNestedApiErrors,
  canAcceptPayment,
  csvFileName,
  toInvoicePayload,
  toPaymentPayload,
} from '../billingUtils';
import InvoiceDetailsDrawer from '../components/InvoiceDetailsDrawer';
import InvoiceFormModal from '../components/InvoiceFormModal';
import { INVOICE_COLUMNS } from '../components/invoiceColumns';
import ListFilters from '../components/ListFilters';
import RecordPaymentModal from '../components/RecordPaymentModal';

const INITIAL_FILTERS = { status: '', departmentId: '', from: '', to: '' };
const INITIAL_SORT = { field: 'issuedAt', order: 'desc' };
const STATUS_OPTIONS = toStatusOptions(INVOICE_STATUS);

const InvoicesPage = () => {
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.BILLING_WRITE);
  const canDelete = can(PERMISSIONS.BILLING_DELETE);
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    invoices,
    meta,
    loading,
    error,
    mutating,
    fetchInvoices,
    createInvoice,
    deleteInvoice,
    recordPayment,
    refresh,
  } = useInvoices();
  const lookups = useBillingLookups();
  const query = useListQuery({ initialFilters: INITIAL_FILTERS, initialSort: INITIAL_SORT });
  const selection = useRowSelection(invoices);

  const createModal = useModal();
  const detailsDrawer = useModal();
  const paymentModal = useModal();
  const deleteDialog = useModal();

  useEffect(() => {
    fetchInvoices(query.params);
  }, [fetchInvoices, query.params]);

  // Deep link from global search: /billing/invoices?search=INV-2026-0001
  const { setSearch } = query;
  useEffect(() => {
    const term = searchParams.get('search');
    if (!term) return;
    setSearch(term);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, setSearch]);

  // Deep link from the overview: /billing/invoices?action=create
  const openCreate = createModal.open;
  useEffect(() => {
    if (searchParams.get(INVOICE_ACTION_PARAM) !== INVOICE_CREATE_ACTION) return;
    if (canWrite) openCreate();
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, canWrite, openCreate]);

  const filterSelects = useMemo(
    () => [
      { key: 'status', label: 'Status', placeholder: 'All statuses', options: STATUS_OPTIONS },
      {
        key: 'departmentId',
        label: 'Department',
        placeholder: 'All departments',
        options: lookups.departmentOptions,
        loading: lookups.loading,
      },
    ],
    [lookups.departmentOptions, lookups.loading],
  );

  // ---------- Mutations ----------
  const handleCreate = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await createInvoice(toInvoicePayload(values));
        toast.success(MESSAGES.CREATED('Invoice'));
        createModal.close();
        refresh();
      } catch (createError) {
        applyNestedApiErrors(createError, helpers);
      }
    },
    [createInvoice, toast, createModal, refresh],
  );

  const handleRecordPayment = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        await recordPayment(paymentModal.data.id, toPaymentPayload(values), {
          reloadSelected: detailsDrawer.isOpen,
        });
        toast.success(BILLING_MESSAGES.PAYMENT_RECORDED);
        paymentModal.close();
      } catch (paymentError) {
        applyApiErrorsToForm(paymentError, helpers);
      }
    },
    [recordPayment, paymentModal, detailsDrawer.isOpen, toast],
  );

  const handleDelete = useCallback(async () => {
    const invoice = deleteDialog.data;
    try {
      await deleteInvoice(invoice.id);
      toast.success(MESSAGES.DELETED('Invoice'));
      selection.deselect(invoice.id);
      deleteDialog.close();
      if (detailsDrawer.data === invoice.id) detailsDrawer.close();
      refresh();
    } catch (deleteError) {
      toast.error(BILLING_MESSAGES.DELETE_FAILED, deleteError.message);
    }
  }, [deleteDialog, deleteInvoice, toast, selection, detailsDrawer, refresh]);

  // Uses the selection cache so rows picked on other pages are exported too.
  const handleExport = useCallback(() => {
    exportToCsv(csvFileName('invoices'), selection.selectedRows, INVOICE_CSV_COLUMNS);
    toast.success(BILLING_MESSAGES.EXPORTED(selection.selectedRows.length));
  }, [selection.selectedRows, toast]);

  // ---------- Table config ----------
  const openDetails = useCallback((invoice) => detailsDrawer.open(invoice.id), [detailsDrawer]);

  const rowActions = useCallback(
    (invoice) => [
      { key: 'view', label: 'View', icon: Eye, onClick: () => openDetails(invoice) },
      {
        key: 'payment',
        label: 'Record Payment',
        icon: CreditCard,
        onClick: () => paymentModal.open(invoice),
        hidden: !canWrite || !canAcceptPayment(invoice),
      },
      {
        key: 'delete',
        label: 'Delete',
        icon: Trash2,
        danger: true,
        onClick: () => deleteDialog.open(invoice),
        hidden: !canDelete,
      },
    ],
    [openDetails, paymentModal, deleteDialog, canWrite, canDelete],
  );

  const bulkActions = useMemo(
    () => [{ key: 'export', label: 'Export CSV', icon: Download, onClick: handleExport }],
    [handleExport],
  );

  const emptyState = query.hasActiveFilters
    ? {
        icon: FileText,
        title: 'No invoices match your filters',
        description: 'Try adjusting your search or filters.',
        action: (
          <Button variant="outline" icon={RotateCcw} onClick={query.resetFilters}>
            Clear filters
          </Button>
        ),
      }
    : {
        icon: FileText,
        title: 'No billing records found',
        description: 'Create an invoice to start tracking charges and payments.',
        action: canWrite && (
          <Button icon={Plus} onClick={() => createModal.open()}>
            Create Invoice
          </Button>
        ),
      };

  return (
    <PageContainer
      title="Invoices"
      subtitle="Create, track and collect patient invoices."
      actions={
        canWrite && (
          <Button icon={Plus} onClick={() => createModal.open()}>
            Create Invoice
          </Button>
        )
      }
    >
      <Card>
        <ListFilters
          filters={query.filters}
          onChange={query.setFilter}
          onReset={query.resetFilters}
          hasActiveFilters={query.hasActiveFilters}
          selects={filterSelects}
          dateLabel="Issued"
        />
      </Card>

      <DataTable
        title="All invoices"
        caption="Invoices"
        columns={INVOICE_COLUMNS}
        data={invoices}
        loading={loading}
        error={error}
        onRetry={refresh}
        search={{
          value: query.search,
          onChange: query.setSearch,
          placeholder: 'Search invoice # or patient…',
        }}
        sort={query.sort}
        onSort={query.setSort}
        pagination={meta}
        onPageChange={query.setPage}
        onLimitChange={query.setLimit}
        selectable
        selectedIds={selection.selectedIds}
        onSelectionChange={selection.onSelectionChange}
        bulkActions={bulkActions}
        rowActions={rowActions}
        onRowClick={openDetails}
        emptyState={emptyState}
      />

      <InvoiceFormModal
        open={createModal.isOpen}
        onClose={createModal.close}
        onSubmit={handleCreate}
        lookups={lookups}
      />

      <InvoiceDetailsDrawer
        open={detailsDrawer.isOpen}
        invoiceId={detailsDrawer.data}
        onClose={detailsDrawer.close}
        onRecordPayment={canWrite ? paymentModal.open : undefined}
      />

      <RecordPaymentModal
        open={paymentModal.isOpen}
        invoice={paymentModal.data}
        onClose={paymentModal.close}
        onSubmit={handleRecordPayment}
      />

      <ConfirmDialog
        open={deleteDialog.isOpen}
        title={MESSAGES.CONFIRM_DELETE_TITLE('Invoice')}
        message={MESSAGES.CONFIRM_DELETE_MESSAGE}
        confirmLabel="Delete"
        loading={mutating}
        onConfirm={handleDelete}
        onCancel={deleteDialog.close}
      />
    </PageContainer>
  );
};

export default InvoicesPage;
