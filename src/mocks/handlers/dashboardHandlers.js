import { http } from 'msw';
import { db } from '../db';
import { WARDS } from '../data/departments';
import { createRandom } from '../random';
import { apiUrl, isAuthorized, latency, ok, unauthorized } from '../utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString();

/** Deterministic daily admissions/discharges keyed by calendar day. */
const dailyFigures = (date) => {
  const dayKey = Math.floor(date.getTime() / DAY_MS);
  const rnd = createRandom(dayKey);
  const weekday = date.getDay();
  const weekendDip = weekday === 0 || weekday === 6 ? -6 : 0;
  const seasonal = Math.round(4 * Math.sin(dayKey / 9));
  const admissions = Math.max(6, 22 + seasonal + weekendDip + rnd.int(-4, 6));
  const discharges = Math.max(4, admissions + rnd.int(-6, 4));
  return { admissions, discharges };
};

const buildTrend = (range) => {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const daysBack = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }[range] ?? 7;
  const days = Array.from({ length: daysBack }, (_, i) => {
    const date = new Date(today.getTime() - (daysBack - 1 - i) * DAY_MS);
    return { date, ...dailyFigures(date) };
  });

  if (range === '7d' || range === '30d') {
    return days.map(({ date, admissions, discharges }) => ({
      label: date.toISOString().slice(0, 10),
      admissions,
      discharges,
    }));
  }

  // 90d -> weekly buckets, 1y -> monthly buckets
  const bucketKey = (date) =>
    range === '1y'
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      : new Date(date.getTime() - date.getDay() * DAY_MS).toISOString().slice(0, 10);
  const buckets = new Map();
  days.forEach(({ date, admissions, discharges }) => {
    const key = bucketKey(date);
    const bucket = buckets.get(key) ?? {
      label: range === '1y' ? `${key}-01` : key,
      admissions: 0,
      discharges: 0,
    };
    bucket.admissions += admissions;
    bucket.discharges += discharges;
    buckets.set(key, bucket);
  });
  return [...buckets.values()];
};

const percentChange = (current, previous) =>
  previous ? Number((((current - previous) / previous) * 100).toFixed(1)) : 0;

const formatTrend = (value) => `${value > 0 ? '+' : ''}${value}%`;

const buildStats = () => {
  const inpatientStatuses = ['admitted', 'critical', 'under_observation'];
  const activePatients = db.patients.filter((patient) =>
    inpatientStatuses.includes(patient.status),
  ).length;
  const today = dailyFigures(new Date());
  const yesterday = dailyFigures(new Date(Date.now() - DAY_MS));
  const occupied = db.beds.filter((bed) => bed.status === 'occupied').length;
  const available = db.beds.filter((bed) => bed.status === 'available').length;
  const appointmentsToday = db.appointments.filter(
    (appointment) => isToday(appointment.date) && appointment.status !== 'cancelled',
  ).length;

  return {
    activePatients: { value: activePatients, trend: formatTrend(4.2), trendType: 'up' },
    admissionsToday: {
      value: today.admissions,
      trend: formatTrend(percentChange(today.admissions, yesterday.admissions)),
      trendType: today.admissions >= yesterday.admissions ? 'up' : 'down',
    },
    availableBeds: {
      value: available,
      occupied,
      total: db.beds.length,
      description: `${occupied} / ${db.beds.length} occupied`,
    },
    appointmentsToday: { value: appointmentsToday, trend: formatTrend(2.5), trendType: 'up' },
  };
};

const buildBedOccupancy = () =>
  WARDS.map((ward) => {
    const wardBeds = db.beds.filter((bed) => bed.departmentId === ward.departmentId);
    const occupied = wardBeds.filter((bed) => bed.status === 'occupied').length;
    return {
      ward: ward.name,
      occupied,
      available: wardBeds.length - occupied,
      total: wardBeds.length,
      rate: wardBeds.length ? Math.round((occupied / wardBeds.length) * 100) : 0,
    };
  });

const buildUpcomingAppointments = () => {
  const now = Date.now();
  return db.appointments
    .filter((appointment) => new Date(appointment.date).getTime() >= now - 30 * 60 * 1000)
    .filter((appointment) => ['scheduled', 'confirmed'].includes(appointment.status))
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 8);
};

const buildRecentActivity = () => {
  const now = Date.now();
  const minutesAgo = (minutes) => new Date(now - minutes * 60 * 1000).toISOString();
  const [p1, p2, p3, p4, p5] = db.patients.slice(0, 5);
  const completed = db.appointments.find((appointment) => appointment.status === 'completed');
  const [inv1, inv2] = db.invoices.filter((invoice) => invoice.status === 'paid');
  const pending = db.invoices.find((invoice) => invoice.status === 'pending');
  return [
    {
      id: 'ACT-1',
      type: 'lab_result',
      title: 'Lab results ready',
      description: `Lipid panel for ${p1.name} is available for review.`,
      timestamp: minutesAgo(4),
      status: 'info',
    },
    {
      id: 'ACT-2',
      type: 'admission',
      title: 'New admission',
      description: `${p2.name} admitted to ${p2.departmentName}.`,
      timestamp: minutesAgo(18),
      status: 'primary',
    },
    {
      id: 'ACT-3',
      type: 'payment',
      title: 'Payment received',
      description: `$${inv1.total.toLocaleString()} received for ${inv1.invoiceNumber}.`,
      timestamp: minutesAgo(35),
      status: 'success',
    },
    {
      id: 'ACT-4',
      type: 'discharge',
      title: 'Patient discharged',
      description: `${p3.name} discharged from ${p3.departmentName}.`,
      timestamp: minutesAgo(52),
      status: 'success',
    },
    {
      id: 'ACT-5',
      type: 'transfer',
      title: 'Patient transferred',
      description: `${p4.name} moved from Emergency to Intensive Care.`,
      timestamp: minutesAgo(74),
      status: 'warning',
    },
    {
      id: 'ACT-6',
      type: 'appointment',
      title: 'Appointment completed',
      description: `${completed.patientName} with ${completed.doctorName}.`,
      timestamp: minutesAgo(96),
      status: 'success',
    },
    {
      id: 'ACT-7',
      type: 'invoice',
      title: 'Invoice generated',
      description: `${pending?.invoiceNumber ?? inv2.invoiceNumber} issued to ${p5.name}.`,
      timestamp: minutesAgo(130),
      status: 'neutral',
    },
    {
      id: 'ACT-8',
      type: 'payment',
      title: 'Payment received',
      description: `$${inv2.total.toLocaleString()} received for ${inv2.invoiceNumber}.`,
      timestamp: minutesAgo(165),
      status: 'success',
    },
  ];
};

const buildBillingSummary = () => {
  const cutoff = Date.now() - 30 * DAY_MS;
  const recent = db.invoices.filter((invoice) => new Date(invoice.issuedAt).getTime() >= cutoff);
  const sum = (items, field) => items.reduce((total, item) => total + (item[field] ?? 0), 0);
  const totalBilled = sum(recent, 'total');
  const collected = sum(recent, 'paid');
  const overdue = sum(
    recent.filter((invoice) => invoice.status === 'overdue'),
    'balance',
  );
  const outstanding = sum(
    recent.filter((invoice) => invoice.status !== 'overdue' && invoice.status !== 'refunded'),
    'balance',
  );
  return {
    period: 'Last 30 days',
    totalBilled,
    collected,
    outstanding,
    overdue,
    collectionRate: totalBilled ? Math.round((collected / totalBilled) * 100) : 0,
    invoiceCount: recent.length,
    trend: '+8.4%',
  };
};

export const dashboardHandlers = [
  http.get(apiUrl('/dashboard/admissions'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const range = new URL(request.url).searchParams.get('range') ?? '7d';
    return ok(buildTrend(range), { message: 'Admissions trend fetched' });
  }),

  http.get(apiUrl('/dashboard'), async ({ request }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    return ok(
      {
        stats: buildStats(),
        admissionsTrend: buildTrend('7d'),
        bedOccupancy: buildBedOccupancy(),
        upcomingAppointments: buildUpcomingAppointments(),
        recentActivity: buildRecentActivity(),
        billingSummary: buildBillingSummary(),
      },
      { message: 'Dashboard fetched successfully' },
    );
  }),
];
