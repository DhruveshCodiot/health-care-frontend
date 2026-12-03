import { useMemo } from 'react';
import { Link } from '@/routes/workspaceNavigation';
import { Card } from '@/components/common';
import { BarChart, useChartTheme } from '@/components/charts';
import { ROUTES } from '@/constants/routes';
import { formatNumber } from '@/utils/formatCurrency';
import { buildWardChartData, buildWardSeries } from '../../utils/bedManagement';
import styles from './BedManagement.module.css';

const ROW_HEIGHT = 38;
const CHART_PADDING = 48;

/** Horizontal stacked bars: occupied / reserved / cleaning / available beds per ward. */
const WardOccupancyCard = ({ wards = [], showBedMapLink = true }) => {
  const theme = useChartTheme();
  const series = useMemo(() => buildWardSeries(theme.series), [theme.series]);
  const data = useMemo(() => buildWardChartData(wards), [wards]);

  return (
    <Card
      title="Occupancy by Ward"
      subtitle="Live bed status for every inpatient ward"
      actions={
        showBedMapLink && (
          <Link to={ROUTES.BEDS} className={styles.cardLink}>
            Open bed map
          </Link>
        )
      }
    >
      <BarChart
        data={data}
        xKey="ward"
        series={series}
        layout="vertical"
        stacked
        height={data.length * ROW_HEIGHT + CHART_PADDING}
        barSize={22}
        valueFormatter={formatNumber}
        ariaLabel="Beds by status for each ward"
      />
    </Card>
  );
};

export default WardOccupancyCard;
