import { useMemo, useState } from 'react';
import { Eye, FileText, ShieldCheck, Undo2 } from 'lucide-react';
import { Card, DataTable, Select, TabPanel, Tabs } from '@/components/common';
import { CLAIM_STATUS, CLAIM_STATUS_META } from '../billingConstants';
import { useInsuranceClaims, useOutstandingInvoices, useRefunds } from '../billingHooks';
import { CLAIM_COLUMNS, REFUND_COLUMNS } from './activityColumns';
import { OUTSTANDING_COLUMNS } from './invoiceColumns';
import styles from './Billing.module.css';

const TAB_PREFIX = 'billing-activity';
const TAB_KEYS = Object.freeze({
  OUTSTANDING: 'outstanding',
  INSURANCE: 'insurance',
  REFUNDS: 'refunds',
});

const CLAIM_STATUS_OPTIONS = Object.values(CLAIM_STATUS).map((value) => ({
  value,
  label: CLAIM_STATUS_META[value].label,
}));

const OutstandingPanel = ({ onViewInvoice }) => {
  const { items, loading, error, reload } = useOutstandingInvoices(true);
  return (
    <DataTable
      clientSide
      columns={OUTSTANDING_COLUMNS}
      data={items}
      loading={loading}
      error={error}
      onRetry={reload}
      onRowClick={onViewInvoice}
      rowActions={(row) => [
        { key: 'view', label: 'View', icon: Eye, onClick: () => onViewInvoice(row) },
      ]}
      caption="Outstanding invoices"
      emptyState={{
        icon: FileText,
        title: 'No outstanding invoices',
        description: 'Every invoice has been settled.',
      }}
    />
  );
};

const InsurancePanel = () => {
  const { items, loading, error, reload } = useInsuranceClaims(true);
  const [status, setStatus] = useState('');
  const rows = useMemo(
    () => (status ? items.filter((claim) => claim.status === status) : items),
    [items, status],
  );

  return (
    <DataTable
      clientSide
      columns={CLAIM_COLUMNS}
      data={rows}
      loading={loading}
      error={error}
      onRetry={reload}
      caption="Insurance claims"
      toolbar={
        <Select
          label="Claim status"
          hideLabel
          placeholder="All statuses"
          options={CLAIM_STATUS_OPTIONS}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          containerClassName={styles.toolbarSelect}
        />
      }
      emptyState={{
        icon: ShieldCheck,
        title: 'No insurance claims found',
        description: 'Try a different status filter.',
      }}
    />
  );
};

const RefundsPanel = () => {
  const { items, loading, error, reload } = useRefunds(true);
  return (
    <DataTable
      clientSide
      columns={REFUND_COLUMNS}
      data={items}
      loading={loading}
      error={error}
      onRetry={reload}
      caption="Refunds"
      emptyState={{
        icon: Undo2,
        title: 'No refunds',
        description: 'Refund requests will appear here.',
      }}
    />
  );
};

/** Receivables, insurance claims and refunds. Each panel loads its data the first time it is opened. */
const BillingActivityTabs = ({ summary, onViewInvoice }) => {
  const [active, setActive] = useState(TAB_KEYS.OUTSTANDING);
  const tabs = [
    { key: TAB_KEYS.OUTSTANDING, label: 'Outstanding', count: summary?.outstandingCount },
    { key: TAB_KEYS.INSURANCE, label: 'Insurance Claims', count: summary?.claimsCount },
    { key: TAB_KEYS.REFUNDS, label: 'Refunds', count: summary?.refundsCount },
  ];

  return (
    <Card padding="none">
      <div className={styles.tabsHeader}>
        <Tabs
          tabs={tabs}
          active={active}
          onChange={setActive}
          idPrefix={TAB_PREFIX}
          label="Billing activity"
        />
      </div>
      <TabPanel idPrefix={TAB_PREFIX} tabKey={active} className={styles.tabPanel}>
        {active === TAB_KEYS.OUTSTANDING && <OutstandingPanel onViewInvoice={onViewInvoice} />}
        {active === TAB_KEYS.INSURANCE && <InsurancePanel />}
        {active === TAB_KEYS.REFUNDS && <RefundsPanel />}
      </TabPanel>
    </Card>
  );
};

export default BillingActivityTabs;
