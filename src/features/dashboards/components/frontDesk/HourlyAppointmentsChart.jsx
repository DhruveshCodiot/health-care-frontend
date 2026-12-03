import { BarChart } from '@/components/charts';
import Card from '@/components/common/Card';
import { HOURLY_SERIES, formatHour } from '../../utils/frontDesk';

/**
 * Today's load per hour: booked appointments and walk-ins, stacked.
 * @param {{ data: Array<{ hour: number, booked: number, walkIns: number }> }} props
 */
const HourlyAppointmentsChart = ({ data = [] }) => (
  <Card title="Today by Hour" subtitle="Booked appointments and walk-ins">
    <BarChart
      data={data}
      xKey="hour"
      series={HOURLY_SERIES}
      xFormatter={formatHour}
      stacked
      height={260}
      ariaLabel="Appointments and walk-ins per hour today"
    />
  </Card>
);

export default HourlyAppointmentsChart;
