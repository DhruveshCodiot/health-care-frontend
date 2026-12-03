import { http } from 'msw';
import { db } from '../db';
import { createRandom } from '../random';
import {
  apiUrl,
  isAuthorized,
  latency,
  notFound,
  ok,
  unauthorized,
  validationError,
} from '../utils';

/**
 * GET /reports/:type?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Every report shares one shape so the UI can render any of them generically:
 * {
 *   type, title, from, to, granularity,
 *   summary: [{ key, label, value, format, hint? }],
 *   charts:  [{ key, kind: 'area'|'bar'|'barVertical'|'donut', title, xKey?, series?, data, format }],
 *   table:   { title, columns: [{ key, label, format, align? }], rows }
 * }
 * `format` is one of number | currency | percent | hours | days | text.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;

const sum = (items, pick) => items.reduce((total, item) => total + (Number(pick(item)) || 0), 0);
const round1 = (value) => Math.round(value * 10) / 10;
const pct = (part, total) => (total ? round1((part / total) * 100) : 0);
const time = (iso) => new Date(iso).getTime();
const toKey = (date) => date.toISOString().slice(0, 10);

const parseDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Calendar days in the inclusive range, each at local noon. */
const eachDay = (from, to) => {
  const days = [];
  for (let cursor = new Date(from); cursor <= to; cursor = new Date(cursor.getTime() + DAY_MS))
    days.push(cursor);
  return days;
};

const granularityFor = (dayCount) => (dayCount <= 45 ? 'day' : dayCount <= 180 ? 'week' : 'month');

const bucketKey = (date, granularity) => {
  if (granularity === 'day') return toKey(date);
  if (granularity === 'week') return toKey(new Date(date.getTime() - date.getDay() * DAY_MS));
  return `${toKey(date).slice(0, 7)}-01`;
};

/**
 * Aggregate per-day values into day/week/month buckets.
 * `mode: 'avg'` averages (census, turnaround); default sums (counts, money).
 */
const bucketize = (days, granularity, valueFor, { mode = 'sum' } = {}) => {
  const buckets = new Map();
  days.forEach((day) => {
    const key = bucketKey(day, granularity);
    const values = valueFor(day);
    const bucket = buckets.get(key) ?? { date: key, __count: 0 };
    Object.entries(values).forEach(([field, value]) => {
      bucket[field] = (bucket[field] ?? 0) + value;
    });
    bucket.__count += 1;
    buckets.set(key, bucket);
  });
  return [...buckets.values()].map(({ __count, ...bucket }) => {
    if (mode !== 'avg') return bucket;
    return Object.fromEntries(
      Object.entries(bucket).map(([field, value]) => [
        field,
        field === 'date' ? value : round1(value / __count),
      ]),
    );
  });
};

const inRange = (iso, from, to) => {
  if (!iso) return false;
  const value = time(iso);
  return (
    value >= from.getTime() - 12 * 60 * 60 * 1000 && value <= to.getTime() + 12 * 60 * 60 * 1000
  );
};

/** Deterministic daily admissions/discharges keyed by calendar day. */
const dailyFlow = (date) => {
  const rnd = createRandom(Math.floor(date.getTime() / DAY_MS) + 11);
  const weekend = [0, 6].includes(date.getDay()) ? -6 : 0;
  const admissions = Math.max(6, 22 + weekend + rnd.int(-4, 6));
  return { admissions, discharges: Math.max(4, admissions + rnd.int(-6, 4)) };
};

const departmentWeights = () => {
  const totalBeds = sum(db.departments, (department) => department.totalBeds || 0) || 1;
  return db.departments
    .filter((department) => department.totalBeds > 0)
    .map((department) => ({ department, weight: department.totalBeds / totalBeds }));
};

// ---------- Report builders ----------
const patientCensus = ({ days, granularity }) => {
  const occupied = db.beds.filter((bed) => bed.status === 'occupied').length;
  const totalBeds = db.beds.length || 1;
  const census = (day) => {
    const rnd = createRandom(Math.floor(day.getTime() / DAY_MS) + 3);
    return Math.max(
      0,
      Math.round(occupied * (0.9 + 0.08 * Math.sin(day.getTime() / (DAY_MS * 9))) + rnd.int(-6, 6)),
    );
  };
  const daily = days.map((day) => census(day));
  const data = bucketize(days, granularity, (day) => ({ census: census(day) }), { mode: 'avg' });
  const statusCounts = [
    'admitted',
    'outpatient',
    'under_observation',
    'critical',
    'discharged',
  ].map((status) => ({
    name: status.replace('_', ' ').replace(/^\w/, (c) => c.toUpperCase()),
    value: db.patients.filter((patient) => patient.status === status).length,
  }));

  const rows = db.departments
    .filter((department) => db.beds.some((bed) => bed.departmentId === department.id))
    .map((department) => {
      const beds = db.beds.filter((bed) => bed.departmentId === department.id);
      const deptOccupied = beds.filter((bed) => bed.status === 'occupied').length;
      return {
        department: department.name,
        beds: beds.length,
        occupied: deptOccupied,
        available: beds.filter((bed) => bed.status === 'available').length,
        occupancy: pct(deptOccupied, beds.length),
      };
    });

  return {
    summary: [
      {
        key: 'avg',
        label: 'Average daily census',
        value: Math.round(sum(daily, (v) => v) / (daily.length || 1)),
        format: 'number',
      },
      { key: 'peak', label: 'Peak census', value: Math.max(...daily, 0), format: 'number' },
      { key: 'current', label: 'Current inpatients', value: occupied, format: 'number' },
      {
        key: 'occupancy',
        label: 'Bed occupancy',
        value: pct(occupied, totalBeds),
        format: 'percent',
      },
    ],
    charts: [
      {
        key: 'census',
        kind: 'area',
        title: 'Inpatient census',
        xKey: 'date',
        series: [{ key: 'census', label: 'Inpatients' }],
        data,
        format: 'number',
      },
      {
        key: 'status',
        kind: 'donut',
        title: 'Patients by status',
        data: statusCounts,
        format: 'number',
      },
    ],
    table: {
      title: 'Occupancy by department',
      columns: [
        { key: 'department', label: 'Department', format: 'text' },
        { key: 'beds', label: 'Beds', format: 'number', align: 'right' },
        { key: 'occupied', label: 'Occupied', format: 'number', align: 'right' },
        { key: 'available', label: 'Available', format: 'number', align: 'right' },
        { key: 'occupancy', label: 'Occupancy', format: 'percent', align: 'right' },
      ],
      rows,
    },
  };
};

const admissionsReport = ({ days, granularity }) => {
  const totals = days.reduce(
    (acc, day) => {
      const { admissions, discharges } = dailyFlow(day);
      return { admissions: acc.admissions + admissions, discharges: acc.discharges + discharges };
    },
    { admissions: 0, discharges: 0 },
  );
  const rnd = createRandom(days.length + 101);
  const rows = departmentWeights().map(({ department, weight }) => {
    const admissions = Math.round(totals.admissions * weight);
    return {
      department: department.name,
      admissions,
      discharges: Math.round(totals.discharges * weight),
      averageStay: rnd.float(
        department.code === 'ICU' ? 5 : 2.5,
        department.code === 'ICU' ? 9 : 6,
        1,
      ),
      readmissionRate: rnd.float(3, 12, 1),
    };
  });

  return {
    summary: [
      { key: 'admissions', label: 'Admissions', value: totals.admissions, format: 'number' },
      { key: 'discharges', label: 'Discharges', value: totals.discharges, format: 'number' },
      {
        key: 'los',
        label: 'Average length of stay',
        value: round1(sum(rows, (r) => r.averageStay) / (rows.length || 1)),
        format: 'days',
      },
      {
        key: 'readmission',
        label: '30-day readmission rate',
        value: round1(sum(rows, (r) => r.readmissionRate) / (rows.length || 1)),
        format: 'percent',
      },
    ],
    charts: [
      {
        key: 'flow',
        kind: 'bar',
        title: 'Admissions vs discharges',
        xKey: 'date',
        series: [
          { key: 'admissions', label: 'Admissions' },
          { key: 'discharges', label: 'Discharges' },
        ],
        data: bucketize(days, granularity, dailyFlow),
        format: 'number',
      },
    ],
    table: {
      title: 'Admissions by department',
      columns: [
        { key: 'department', label: 'Department', format: 'text' },
        { key: 'admissions', label: 'Admissions', format: 'number', align: 'right' },
        { key: 'discharges', label: 'Discharges', format: 'number', align: 'right' },
        { key: 'averageStay', label: 'Avg. stay', format: 'days', align: 'right' },
        { key: 'readmissionRate', label: 'Readmission rate', format: 'percent', align: 'right' },
      ],
      rows,
    },
  };
};

const revenueReport = ({ from, to, days, granularity }) => {
  const invoices = db.invoices.filter(
    (invoice) =>
      !['refunded', 'cancelled'].includes(invoice.status) && inRange(invoice.issuedAt, from, to),
  );
  const payments = (db.payments ?? []).filter(
    (payment) => payment.status === 'success' && inRange(payment.paidAt, from, to),
  );
  const billed = sum(invoices, (invoice) => invoice.total);
  const collected = sum(payments, (payment) => payment.amount);

  const byDay = (collection, field, valueField) =>
    collection.reduce((acc, item) => {
      const key = toKey(new Date(item[field]));
      acc[key] = (acc[key] ?? 0) + item[valueField];
      return acc;
    }, {});
  const billedByDay = byDay(invoices, 'issuedAt', 'total');
  const collectedByDay = byDay(payments, 'paidAt', 'amount');

  const rows = db.departments
    .map((department) => {
      const deptInvoices = invoices.filter((invoice) => invoice.departmentId === department.id);
      const deptBilled = sum(deptInvoices, (invoice) => invoice.total);
      const deptPaid = sum(deptInvoices, (invoice) => invoice.paid);
      return {
        department: department.name,
        invoices: deptInvoices.length,
        billed: deptBilled,
        collected: deptPaid,
        outstanding: sum(deptInvoices, (invoice) => invoice.balance),
        collectionRate: pct(deptPaid, deptBilled),
      };
    })
    .filter((row) => row.invoices > 0)
    .sort((a, b) => b.billed - a.billed);

  return {
    summary: [
      { key: 'billed', label: 'Total billed', value: billed, format: 'currency' },
      { key: 'collected', label: 'Collected', value: collected, format: 'currency' },
      {
        key: 'outstanding',
        label: 'Outstanding',
        value: sum(invoices, (invoice) => invoice.balance),
        format: 'currency',
      },
      {
        key: 'average',
        label: 'Average invoice',
        value: invoices.length ? Math.round(billed / invoices.length) : 0,
        format: 'currency',
      },
    ],
    charts: [
      {
        key: 'trend',
        kind: 'area',
        title: 'Billed vs collected',
        xKey: 'date',
        series: [
          { key: 'billed', label: 'Billed' },
          { key: 'collected', label: 'Collected' },
        ],
        data: bucketize(days, granularity, (day) => ({
          billed: billedByDay[toKey(day)] ?? 0,
          collected: collectedByDay[toKey(day)] ?? 0,
        })),
        format: 'currency',
      },
      {
        key: 'departments',
        kind: 'barVertical',
        title: 'Billed by department',
        xKey: 'department',
        series: [{ key: 'billed', label: 'Billed' }],
        data: rows
          .slice(0, 8)
          .map(({ department, billed: value }) => ({ department, billed: value })),
        format: 'currency',
      },
    ],
    table: {
      title: 'Revenue by department',
      columns: [
        { key: 'department', label: 'Department', format: 'text' },
        { key: 'invoices', label: 'Invoices', format: 'number', align: 'right' },
        { key: 'billed', label: 'Billed', format: 'currency', align: 'right' },
        { key: 'collected', label: 'Collected', format: 'currency', align: 'right' },
        { key: 'outstanding', label: 'Outstanding', format: 'currency', align: 'right' },
        { key: 'collectionRate', label: 'Collection rate', format: 'percent', align: 'right' },
      ],
      rows,
    },
  };
};

const departmentPerformance = ({ from, to }) => {
  const rows = db.departments.map((department) => {
    const appointments = db.appointments.filter(
      (appointment) =>
        appointment.departmentId === department.id && inRange(appointment.date, from, to),
    );
    const completed = appointments.filter(
      (appointment) => appointment.status === 'completed',
    ).length;
    const beds = db.beds.filter((bed) => bed.departmentId === department.id);
    const revenue = sum(
      db.invoices.filter(
        (invoice) => invoice.departmentId === department.id && inRange(invoice.issuedAt, from, to),
      ),
      (invoice) => invoice.total,
    );
    return {
      department: department.name,
      doctors: db.doctors.filter((doctor) => doctor.departmentId === department.id).length,
      patients: db.patients.filter((patient) => patient.departmentId === department.id).length,
      appointments: appointments.length,
      completionRate: pct(completed, appointments.length),
      occupancy: beds.length
        ? pct(beds.filter((bed) => bed.status === 'occupied').length, beds.length)
        : null,
      revenue,
    };
  });
  const ranked = [...rows].sort((a, b) => b.revenue - a.revenue);
  const withBeds = rows.filter((row) => row.occupancy !== null);

  return {
    summary: [
      { key: 'departments', label: 'Departments', value: rows.length, format: 'number' },
      {
        key: 'top',
        label: 'Top department by revenue',
        value: ranked[0]?.department ?? '—',
        format: 'text',
      },
      {
        key: 'appointments',
        label: 'Appointments',
        value: sum(rows, (row) => row.appointments),
        format: 'number',
      },
      {
        key: 'occupancy',
        label: 'Average bed occupancy',
        value: round1(sum(withBeds, (row) => row.occupancy) / (withBeds.length || 1)),
        format: 'percent',
      },
    ],
    charts: [
      {
        key: 'revenue',
        kind: 'barVertical',
        title: 'Revenue by department',
        xKey: 'department',
        series: [{ key: 'revenue', label: 'Revenue' }],
        data: ranked
          .filter((row) => row.revenue > 0)
          .map(({ department, revenue }) => ({ department, revenue })),
        format: 'currency',
      },
      {
        key: 'appointments',
        kind: 'barVertical',
        title: 'Appointments by department',
        xKey: 'department',
        series: [{ key: 'appointments', label: 'Appointments' }],
        data: [...rows]
          .sort((a, b) => b.appointments - a.appointments)
          .map(({ department, appointments }) => ({ department, appointments })),
        format: 'number',
      },
    ],
    table: {
      title: 'Department scorecard',
      columns: [
        { key: 'department', label: 'Department', format: 'text' },
        { key: 'doctors', label: 'Doctors', format: 'number', align: 'right' },
        { key: 'patients', label: 'Patients', format: 'number', align: 'right' },
        { key: 'appointments', label: 'Appointments', format: 'number', align: 'right' },
        { key: 'completionRate', label: 'Completion', format: 'percent', align: 'right' },
        { key: 'occupancy', label: 'Occupancy', format: 'percent', align: 'right' },
        { key: 'revenue', label: 'Revenue', format: 'currency', align: 'right' },
      ],
      rows: ranked,
    },
  };
};

const appointmentAnalytics = ({ from, to, days, granularity }) => {
  const appointments = db.appointments.filter((appointment) => inRange(appointment.date, from, to));
  const countBy = (status) =>
    appointments.filter((appointment) => appointment.status === status).length;
  const perDay = appointments.reduce((acc, appointment) => {
    const key = toKey(new Date(appointment.date));
    acc[key] = acc[key] ?? { completed: 0, cancelled: 0, upcoming: 0 };
    if (appointment.status === 'completed') acc[key].completed += 1;
    else if (['cancelled', 'no_show'].includes(appointment.status)) acc[key].cancelled += 1;
    else acc[key].upcoming += 1;
    return acc;
  }, {});

  const statuses = [
    ['completed', 'Completed'],
    ['scheduled', 'Scheduled'],
    ['confirmed', 'Confirmed'],
    ['cancelled', 'Cancelled'],
    ['no_show', 'No show'],
  ];
  const types = [...new Set(appointments.map((appointment) => appointment.type))];
  const rows = types
    .map((type) => {
      const ofType = appointments.filter((appointment) => appointment.type === type);
      const completed = ofType.filter((appointment) => appointment.status === 'completed').length;
      return {
        type,
        total: ofType.length,
        completed,
        cancelled: ofType.filter((appointment) => appointment.status === 'cancelled').length,
        noShow: ofType.filter((appointment) => appointment.status === 'no_show').length,
        averageDuration: Math.round(
          sum(ofType, (appointment) => appointment.duration) / (ofType.length || 1),
        ),
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    summary: [
      { key: 'total', label: 'Appointments', value: appointments.length, format: 'number' },
      { key: 'completed', label: 'Completed', value: countBy('completed'), format: 'number' },
      {
        key: 'cancelRate',
        label: 'Cancellation rate',
        value: pct(countBy('cancelled'), appointments.length),
        format: 'percent',
      },
      {
        key: 'noShow',
        label: 'No-show rate',
        value: pct(countBy('no_show'), appointments.length),
        format: 'percent',
      },
    ],
    charts: [
      {
        key: 'volume',
        kind: 'bar',
        stacked: true,
        title: 'Appointment volume',
        xKey: 'date',
        series: [
          { key: 'completed', label: 'Completed' },
          { key: 'upcoming', label: 'Scheduled' },
          { key: 'cancelled', label: 'Cancelled / no-show' },
        ],
        data: bucketize(
          days,
          granularity,
          (day) => perDay[toKey(day)] ?? { completed: 0, cancelled: 0, upcoming: 0 },
        ),
        format: 'number',
      },
      {
        key: 'status',
        kind: 'donut',
        title: 'By status',
        data: statuses
          .map(([status, name]) => ({ name, value: countBy(status) }))
          .filter((entry) => entry.value > 0),
        format: 'number',
      },
    ],
    table: {
      title: 'Appointments by type',
      columns: [
        { key: 'type', label: 'Type', format: 'text' },
        { key: 'total', label: 'Total', format: 'number', align: 'right' },
        { key: 'completed', label: 'Completed', format: 'number', align: 'right' },
        { key: 'cancelled', label: 'Cancelled', format: 'number', align: 'right' },
        { key: 'noShow', label: 'No-show', format: 'number', align: 'right' },
        { key: 'averageDuration', label: 'Avg. duration (min)', format: 'number', align: 'right' },
      ],
      rows,
    },
  };
};

const LAB_TESTS = [
  ['Complete blood count', 'Hematology', 2, 4],
  ['Basic metabolic panel', 'Biochemistry', 3, 4],
  ['Lipid panel', 'Biochemistry', 6, 24],
  ['Liver function test', 'Biochemistry', 5, 12],
  ['Urinalysis', 'Clinical pathology', 1.5, 4],
  ['Blood culture', 'Microbiology', 40, 72],
  ['HbA1c', 'Biochemistry', 8, 24],
  ['Troponin I', 'Cardiac markers', 0.8, 1],
  ['Thyroid panel', 'Immunology', 10, 24],
  ['COVID-19 PCR', 'Molecular', 7, 12],
];

/** Synthetic but stable turnaround figures (hours) per test and day. */
const labTurnaround = ({ days, granularity }) => {
  const rows = LAB_TESTS.map(([test, section, typical, target], index) => {
    const rnd = createRandom(index * 97 + days.length);
    const orders = Math.round(days.length * rnd.float(2, 14));
    const averageTat = round1(typical * rnd.float(0.85, 1.25));
    return {
      test,
      section,
      orders,
      averageTat,
      targetTat: target,
      withinTarget: Math.min(
        99.5,
        round1(rnd.float(78, 98) - Math.max(0, averageTat - target) * 2),
      ),
    };
  });
  const totalOrders = sum(rows, (row) => row.orders);
  const weightedTat = round1(sum(rows, (row) => row.averageTat * row.orders) / (totalOrders || 1));
  const trend = bucketize(
    days,
    granularity,
    (day) => {
      const rnd = createRandom(Math.floor(day.getTime() / DAY_MS) + 29);
      return {
        routine: round1(weightedTat * rnd.float(0.85, 1.15)),
        stat: round1(rnd.float(0.7, 1.4)),
      };
    },
    { mode: 'avg' },
  );

  return {
    summary: [
      { key: 'orders', label: 'Tests completed', value: totalOrders, format: 'number' },
      { key: 'tat', label: 'Average turnaround', value: weightedTat, format: 'hours' },
      {
        key: 'within',
        label: 'Within target',
        value: round1(sum(rows, (row) => row.withinTarget * row.orders) / (totalOrders || 1)),
        format: 'percent',
      },
      {
        key: 'stat',
        label: 'STAT average turnaround',
        value: round1(sum(trend, (row) => row.stat) / (trend.length || 1)),
        format: 'hours',
      },
    ],
    charts: [
      {
        key: 'trend',
        kind: 'area',
        title: 'Average turnaround (hours)',
        xKey: 'date',
        series: [
          { key: 'routine', label: 'Routine' },
          { key: 'stat', label: 'STAT' },
        ],
        data: trend,
        format: 'hours',
      },
      {
        key: 'tests',
        kind: 'barVertical',
        title: 'Turnaround by test (hours)',
        xKey: 'test',
        series: [{ key: 'averageTat', label: 'Average TAT' }],
        data: [...rows]
          .sort((a, b) => b.averageTat - a.averageTat)
          .map(({ test, averageTat }) => ({ test, averageTat })),
        format: 'hours',
      },
    ],
    table: {
      title: 'Turnaround by test',
      columns: [
        { key: 'test', label: 'Test', format: 'text' },
        { key: 'section', label: 'Section', format: 'text' },
        { key: 'orders', label: 'Tests', format: 'number', align: 'right' },
        { key: 'averageTat', label: 'Avg. TAT', format: 'hours', align: 'right' },
        { key: 'targetTat', label: 'Target', format: 'hours', align: 'right' },
        { key: 'withinTarget', label: 'Within target', format: 'percent', align: 'right' },
      ],
      rows,
    },
  };
};

const REPORTS = {
  'patient-census': { title: 'Patient census', build: patientCensus },
  admissions: { title: 'Admissions & discharges', build: admissionsReport },
  revenue: { title: 'Revenue', build: revenueReport },
  'department-performance': { title: 'Department performance', build: departmentPerformance },
  appointments: { title: 'Appointment analytics', build: appointmentAnalytics },
  'lab-turnaround': { title: 'Lab turnaround', build: labTurnaround },
};

export const reportHandlers = [
  http.get(apiUrl('/reports/:type'), async ({ request, params }) => {
    await latency();
    if (!isAuthorized(request)) return unauthorized();
    const report = REPORTS[params.type];
    if (!report) return notFound('Report');

    const { searchParams } = new URL(request.url);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const to = parseDay(searchParams.get('to')) ?? today;
    const from = parseDay(searchParams.get('from')) ?? new Date(to.getTime() - 29 * DAY_MS);

    const errors = [];
    if (from > to)
      errors.push({ field: 'from', message: 'Start date must be on or before the end date' });
    if ((to - from) / DAY_MS > MAX_RANGE_DAYS)
      errors.push({ field: 'from', message: 'Date range cannot exceed one year' });
    if (errors.length) return validationError(errors);

    const days = eachDay(from, to);
    const granularity = granularityFor(days.length);
    const content = report.build({ from, to, days, granularity });

    return ok(
      {
        type: params.type,
        title: report.title,
        from: toKey(from),
        to: toKey(to),
        granularity,
        generatedAt: new Date().toISOString(),
        ...content,
      },
      { message: `${report.title} report generated` },
    );
  }),
];
