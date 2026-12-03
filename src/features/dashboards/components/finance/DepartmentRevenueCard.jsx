import { Building2 } from 'lucide-react';
import { Card, EmptyState } from '@/components/common';
import { BarChart } from '@/components/charts';
import { DEPARTMENT_SERIES, formatMoneyCompact } from '../../utils/finance';

const ROW_HEIGHT = 34;
const CHART_PADDING = 40;

/** Billed revenue per department for the selected range (top 8). */
const DepartmentRevenueCard = ({ departments = [] }) => (
  <Card title="Revenue by Department" subtitle="Top departments by billed revenue">
    {departments.length ? (
      <BarChart
        data={departments}
        xKey="department"
        series={DEPARTMENT_SERIES}
        layout="vertical"
        height={Math.max(180, departments.length * ROW_HEIGHT + CHART_PADDING)}
        barSize={18}
        valueFormatter={formatMoneyCompact}
        ariaLabel="Revenue by department"
      />
    ) : (
      <EmptyState compact icon={Building2} title="No billed revenue in this period" />
    )}
  </Card>
);

export default DepartmentRevenueCard;
