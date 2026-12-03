import { AreaChart } from '@/components/charts';
import Card from '@/components/common/Card';
import EmptyState from '@/components/common/EmptyState';
import { ARRIVAL_SERIES } from '../../utils/emergency';

/** Today's arrivals per hour, split by mode of arrival. */
const ArrivalsCard = ({ data, total }) => (
  <Card title="Arrivals Today" subtitle={`${total} arrivals by hour, walk-in vs ambulance`}>
    {data?.length ? (
      <AreaChart
        data={data}
        xKey="hour"
        series={ARRIVAL_SERIES}
        stacked
        height={260}
        ariaLabel="Emergency department arrivals per hour today"
      />
    ) : (
      <EmptyState compact title="No arrivals yet today" />
    )}
  </Card>
);

export default ArrivalsCard;
