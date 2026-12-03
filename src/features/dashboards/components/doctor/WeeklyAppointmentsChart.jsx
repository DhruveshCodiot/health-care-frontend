import { BarChart } from '@/components/charts';
import Card from '@/components/common/Card';
import { WEEKLY_SERIES, formatWeekday } from '../../utils/doctor';

/**
 * Scheduled vs completed visits, three days either side of today.
 * @param {{ data: Array<{ date: string, scheduled: number, completed: number }> }} props
 */
const WeeklyAppointmentsChart = ({ data = [] }) => (
  <Card title="This Week" subtitle="Scheduled vs completed appointments">
    <BarChart
      data={data}
      xKey="date"
      series={WEEKLY_SERIES}
      xFormatter={formatWeekday}
      height={220}
      barSize={14}
      ariaLabel="Appointments this week: scheduled and completed per day"
    />
  </Card>
);

export default WeeklyAppointmentsChart;
