import { useMemo } from 'react';
import { Card } from '@/components/common';
import { BarChart } from '@/components/charts';
import {
  TURNOVER_SERIES,
  buildTurnoverChartData,
  formatDuration,
  getAverageTurnover,
} from '../../utils/bedManagement';

/** Average vacated-to-ready time per ward, split into cleaning and idle time. */
const TurnoverByWardCard = ({ turnover = [] }) => {
  const data = useMemo(() => buildTurnoverChartData(turnover), [turnover]);
  const average = useMemo(() => getAverageTurnover(turnover), [turnover]);

  return (
    <Card
      title="Bed Turnover Time"
      subtitle={`Vacated to ready, last 7 days · ${formatDuration(average)} average`}
    >
      <BarChart
        data={data}
        xKey="ward"
        series={TURNOVER_SERIES}
        stacked
        height={280}
        valueFormatter={formatDuration}
        ariaLabel="Average bed turnover minutes by ward"
      />
    </Card>
  );
};

export default TurnoverByWardCard;
