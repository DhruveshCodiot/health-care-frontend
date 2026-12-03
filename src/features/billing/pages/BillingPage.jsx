import { useCallback, useMemo, useState } from 'react';
import { FileText, Plus, RefreshCw } from 'lucide-react';
import { Button, ErrorState, Spinner } from '@/components/common';
import PageContainer from '@/components/layout/PageContainer';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { useModal } from '@/hooks/useModal';
import { usePermission } from '@/hooks/usePermission';
import { formatDate } from '@/utils/formatDate';
import {
  BILLING_RANGES,
  DEFAULT_BILLING_RANGE,
  INVOICE_ACTION_PARAM,
  INVOICE_CREATE_ACTION,
} from '../billingConstants';
import { useBillingOverview } from '../billingHooks';
import { buildBillingStats } from '../billingStats';
import BillingActivityTabs from '../components/BillingActivityTabs';
import BillingStatCards from '../components/BillingStatCards';
import InvoiceDetailsDrawer from '../components/InvoiceDetailsDrawer';
import RecentInvoicesCard from '../components/RecentInvoicesCard';
import { DepartmentRevenueCard, PaymentMethodsCard } from '../components/RevenueBreakdownCards';
import RevenueTrendCard from '../components/RevenueTrendCard';
import SegmentedControl from '../components/SegmentedControl';
import styles from '../components/Billing.module.css';

const CREATE_INVOICE_PATH = `${ROUTES.BILLING_INVOICES}?${INVOICE_ACTION_PARAM}=${INVOICE_CREATE_ACTION}`;

const BillingPage = () => {
  const { can } = usePermission();
  const canWrite = can(PERMISSIONS.BILLING_WRITE);
  const [range, setRange] = useState(DEFAULT_BILLING_RANGE);
  const { overview, loading, refreshing, error, reload } = useBillingOverview(range);
  const detailsDrawer = useModal();

  const stats = useMemo(() => buildBillingStats(overview?.summary), [overview]);
  const openInvoice = useCallback((invoice) => detailsDrawer.open(invoice.id), [detailsDrawer]);
  const periodLabel = overview ? `${formatDate(overview.from)} – ${formatDate(overview.to)}` : '';

  return (
    <PageContainer
      title="Billing"
      subtitle="Revenue, collections and receivables at a glance."
      actions={
        <>
          <Button variant="outline" icon={FileText} to={ROUTES.BILLING_INVOICES}>
            View Invoices
          </Button>
          {canWrite && (
            <Button icon={Plus} to={CREATE_INVOICE_PATH}>
              Create Invoice
            </Button>
          )}
        </>
      }
    >
      <div className={styles.toolbarRow}>
        <SegmentedControl
          label="Time range"
          options={BILLING_RANGES}
          value={range}
          onChange={setRange}
        />
        <div className={styles.toolbarMeta} aria-live="polite">
          {refreshing ? (
            <Spinner size="sm" label="Refreshing" />
          ) : (
            periodLabel && <span>{periodLabel}</span>
          )}
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={RefreshCw}
            aria-label="Refresh billing overview"
            onClick={reload}
            disabled={loading || refreshing}
          />
        </div>
      </div>

      {error && !overview ? (
        <ErrorState
          title="Unable to load billing overview"
          message={error.message}
          onRetry={reload}
        />
      ) : (
        <>
          <BillingStatCards stats={stats} loading={loading} />

          <div className={styles.chartsRow}>
            <RevenueTrendCard
              data={overview?.revenueTrend}
              granularity={overview?.granularity}
              loading={loading}
            />
            <PaymentMethodsCard data={overview?.byPaymentMethod} loading={loading} />
          </div>

          <div className="grid grid-2">
            <DepartmentRevenueCard data={overview?.byDepartment} loading={loading} />
            <RecentInvoicesCard
              invoices={overview?.recentInvoices}
              loading={loading}
              onViewInvoice={openInvoice}
            />
          </div>

          <BillingActivityTabs summary={overview?.summary} onViewInvoice={openInvoice} />
        </>
      )}

      <InvoiceDetailsDrawer
        open={detailsDrawer.isOpen}
        invoiceId={detailsDrawer.data}
        onClose={detailsDrawer.close}
      />
    </PageContainer>
  );
};

export default BillingPage;
