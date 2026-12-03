import { useCallback, useMemo } from 'react';
import { Download, FileText, Receipt, RotateCcw } from 'lucide-react';
import { Button, Card, DataTable, ErrorState } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PAYMENT_STATUS, toStatusOptions } from '@/constants/status';
import { ROUTES } from '@/constants/routes';
import { useListQuery } from '@/hooks/useListQuery';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { exportToCsv } from '@/utils/helpers';
import { BILLING_MESSAGES, PAYMENT_METHOD_OPTIONS } from '../billingConstants';
import { usePaymentSummary, usePayments, useRowSelection } from '../billingHooks';
import { buildPaymentStats } from '../billingStats';
import { PAYMENT_CSV_COLUMNS, csvFileName } from '../billingUtils';
import { PAYMENT_COLUMNS } from '../components/activityColumns';
import BillingStatCards from '../components/BillingStatCards';
import InvoiceDetailsDrawer from '../components/InvoiceDetailsDrawer';
import ListFilters from '../components/ListFilters';

const INITIAL_FILTERS = { status: '', method: '', from: '', to: '' };
const INITIAL_SORT = { field: 'paidAt', order: 'desc' };
const FILTER_SELECTS = [
  {
    key: 'status',
    label: 'Status',
    placeholder: 'All statuses',
    options: toStatusOptions(PAYMENT_STATUS),
  },
  { key: 'method', label: 'Method', placeholder: 'All methods', options: PAYMENT_METHOD_OPTIONS },
];

const PaymentsPage = () => {
  const toast = useToast();
  const query = useListQuery({ initialFilters: INITIAL_FILTERS, initialSort: INITIAL_SORT });
  const { payments, meta, loading, error, reload } = usePayments(query.params);
  const {
    summary,
    loading: summaryLoading,
    error: summaryError,
    reload: reloadSummary,
  } = usePaymentSummary();
  const selection = useRowSelection(payments);
  const invoiceDrawer = useModal();

  const stats = useMemo(() => buildPaymentStats(summary ?? {}), [summary]);

  const handleExport = useCallback(() => {
    exportToCsv(csvFileName('payments'), selection.selectedRows, PAYMENT_CSV_COLUMNS);
    toast.success(BILLING_MESSAGES.EXPORTED(selection.selectedRows.length));
  }, [selection.selectedRows, toast]);

  const bulkActions = useMemo(
    () => [{ key: 'export', label: 'Export CSV', icon: Download, onClick: handleExport }],
    [handleExport],
  );

  const openInvoice = useCallback(
    (payment) => invoiceDrawer.open(payment.invoiceId),
    [invoiceDrawer],
  );
  const rowActions = useCallback(
    (payment) => [
      {
        key: 'invoice',
        label: 'View invoice',
        icon: FileText,
        onClick: () => openInvoice(payment),
      },
    ],
    [openInvoice],
  );

  const emptyState = query.hasActiveFilters
    ? {
        icon: Receipt,
        title: 'No payments match your filters',
        description: 'Try adjusting your search or filters.',
        action: (
          <Button variant="outline" icon={RotateCcw} onClick={query.resetFilters}>
            Clear filters
          </Button>
        ),
      }
    : {
        icon: Receipt,
        title: 'No payments recorded',
        description: 'Payments recorded against invoices appear here.',
        action: (
          <Button variant="outline" icon={FileText} to={ROUTES.BILLING_INVOICES}>
            Go to Invoices
          </Button>
        ),
      };

  return (
    <PageContainer
      title="Payments"
      subtitle="Collections, refunds and failed payment attempts."
      actions={
        <Button variant="outline" icon={FileText} to={ROUTES.BILLING_INVOICES}>
          View Invoices
        </Button>
      }
    >
      {summaryError && !summary ? (
        <ErrorState
          compact
          title="Unable to load payment summary"
          message={summaryError.message}
          onRetry={reloadSummary}
        />
      ) : (
        <BillingStatCards stats={stats} loading={summaryLoading} />
      )}

      <Card>
        <ListFilters
          filters={query.filters}
          onChange={query.setFilter}
          onReset={query.resetFilters}
          hasActiveFilters={query.hasActiveFilters}
          selects={FILTER_SELECTS}
          dateLabel="Paid"
        />
      </Card>

      <DataTable
        title="Payment history"
        caption="Payments"
        columns={PAYMENT_COLUMNS}
        data={payments}
        loading={loading}
        error={error}
        onRetry={reload}
        search={{
          value: query.search,
          onChange: query.setSearch,
          placeholder: 'Search payment, invoice or patient…',
        }}
        sort={query.sort}
        onSort={query.setSort}
        pagination={meta ?? undefined}
        onPageChange={query.setPage}
        onLimitChange={query.setLimit}
        selectable
        selectedIds={selection.selectedIds}
        onSelectionChange={selection.onSelectionChange}
        bulkActions={bulkActions}
        rowActions={rowActions}
        onRowClick={openInvoice}
        emptyState={emptyState}
      />

      <InvoiceDetailsDrawer
        open={invoiceDrawer.isOpen}
        invoiceId={invoiceDrawer.data}
        onClose={invoiceDrawer.close}
      />
    </PageContainer>
  );
};

export default PaymentsPage;
