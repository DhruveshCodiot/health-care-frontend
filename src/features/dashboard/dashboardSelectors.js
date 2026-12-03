import { Activity, BedDouble, CalendarCheck, UserPlus } from 'lucide-react';
import { formatNumber } from '@/utils/formatCurrency';
import { formatDate } from '@/utils/formatDate';

/** Map the API `stats` object to StatCard props (keeps formatting out of JSX). */
export const buildKpiCards = (stats) => {
  if (!stats) return [];
  return [
    {
      key: 'activePatients',
      title: 'Active Patients',
      value: formatNumber(stats.activePatients.value),
      trend: stats.activePatients.trend,
      trendType: stats.activePatients.trendType,
      description: 'vs last week',
      icon: Activity,
      tone: 'primary',
    },
    {
      key: 'admissionsToday',
      title: 'Admissions Today',
      value: formatNumber(stats.admissionsToday.value),
      trend: stats.admissionsToday.trend,
      trendType: stats.admissionsToday.trendType,
      description: 'vs yesterday',
      icon: UserPlus,
      tone: 'accent',
    },
    {
      key: 'availableBeds',
      title: 'Available Beds',
      value: formatNumber(stats.availableBeds.value),
      description: stats.availableBeds.description,
      icon: BedDouble,
      tone: 'warning',
    },
    {
      key: 'appointmentsToday',
      title: 'Appointments Today',
      value: formatNumber(stats.appointmentsToday.value),
      trend: stats.appointmentsToday.trend,
      trendType: stats.appointmentsToday.trendType,
      description: 'vs last week',
      icon: CalendarCheck,
      tone: 'purple',
    },
  ];
};

/** X-axis label formatter appropriate to the selected range. */
export const getTrendLabelFormatter = (range) =>
  range === '1y'
    ? (value) => formatDate(value, 'monthYear')
    : (value) => formatDate(value, 'dayMonth');

export const summarizeTrend = (trend = []) =>
  trend.reduce(
    (totals, point) => ({
      admissions: totals.admissions + point.admissions,
      discharges: totals.discharges + point.discharges,
    }),
    { admissions: 0, discharges: 0 },
  );

export const summarizeOccupancy = (wards = []) => {
  const occupied = wards.reduce((sum, ward) => sum + ward.occupied, 0);
  const total = wards.reduce((sum, ward) => sum + ward.total, 0);
  return {
    occupied,
    total,
    available: total - occupied,
    rate: total ? Math.round((occupied / total) * 100) : 0,
  };
};
