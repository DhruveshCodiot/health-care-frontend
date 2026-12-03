import { ArrowRight, FileText } from 'lucide-react';
import { Button, Card, DataTable } from '@/components/common';
import { ROUTES } from '@/constants/routes';
import { RECENT_INVOICE_COLUMNS } from './invoiceColumns';

const RecentInvoicesCard = ({ invoices = [], loading, onViewInvoice }) => (
  <Card
    title="Recent invoices"
    subtitle="Latest invoices issued"
    padding="none"
    actions={
      <Button variant="ghost" size="sm" iconRight={ArrowRight} to={ROUTES.BILLING_INVOICES}>
        View all
      </Button>
    }
  >
    <DataTable
      columns={RECENT_INVOICE_COLUMNS}
      data={invoices}
      loading={loading}
      skeletonRows={6}
      onRowClick={onViewInvoice}
      caption="Recent invoices"
      emptyState={{
        icon: FileText,
        title: 'No billing records found',
        description: 'Invoices you create appear here.',
      }}
    />
  </Card>
);

export default RecentInvoicesCard;
