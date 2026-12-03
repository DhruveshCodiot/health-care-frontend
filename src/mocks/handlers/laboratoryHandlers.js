import { http } from 'msw';
import { LAB_STATUS } from '@/constants/status';
import { isSameDay, toInputDate } from '@/utils/formatDate';
import { createCrudHandlers } from '../crud';
import { LAB_PRIORITIES, buildResults, labOrders, labTests } from '../data/laboratory';
import { db, findById } from '../db';
import {
  apiUrl,
  fail,
  isAuthorized,
  latency,
  notFound,
  ok,
  queryCollection,
  unauthorized,
  validationError,
} from '../utils';

const BASE = '/laboratory';
const ORDERS = `${BASE}/orders`;
const TESTS = `${BASE}/tests`;
const DAY_MS = 24 * 60 * 60 * 1000;
const RESULTED = [LAB_STATUS.COMPLETED, LAB_STATUS.CRITICAL];
const OPEN = [LAB_STATUS.PENDING, LAB_STATUS.PROCESSING];

const guard = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

const findOrder = (id) => labOrders.find((order) => order.id === id);

const buildSummary = (days = 14) => {
  const now = Date.now();
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(now - (days - 1 - index) * DAY_MS);
    return {
      date: toInputDate(date),
      ordered: labOrders.filter((order) => isSameDay(order.orderedAt, date)).length,
      completed: labOrders.filter(
        (order) => order.completedAt && isSameDay(order.completedAt, date),
      ).length,
    };
  });
  const byStatus = Object.values(LAB_STATUS).map((status) => ({
    status,
    count: labOrders.filter((order) => order.status === status).length,
  }));
  const categories = [...new Set(labTests.map((test) => test.category))];
  const byCategory = categories
    .map((category) => ({
      category,
      count: labOrders.filter((order) => order.category === category).length,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    pending: labOrders.filter((order) => order.status === LAB_STATUS.PENDING).length,
    processing: labOrders.filter((order) => order.status === LAB_STATUS.PROCESSING).length,
    completedToday: labOrders.filter(
      (order) => RESULTED.includes(order.status) && isSameDay(order.completedAt, now),
    ).length,
    critical: labOrders.filter((order) => order.status === LAB_STATUS.CRITICAL).length,
    criticalToday: labOrders.filter(
      (order) => order.status === LAB_STATUS.CRITICAL && isSameDay(order.completedAt, now),
    ).length,
    orderedToday: labOrders.filter((order) => isSameDay(order.orderedAt, now)).length,
    statOpen: labOrders.filter((order) => order.priority === 'stat' && OPEN.includes(order.status))
      .length,
    daily,
    byStatus,
    byCategory,
  };
};

const validateOrder = (payload = {}) => {
  const errors = [];
  if (!payload.patientId) errors.push({ field: 'patientId', message: 'Patient is required' });
  else if (!findById('patients', payload.patientId)) {
    errors.push({ field: 'patientId', message: 'Selected patient does not exist' });
  }
  if (!payload.doctorId)
    errors.push({ field: 'doctorId', message: 'Requesting doctor is required' });
  else if (!findById('doctors', payload.doctorId)) {
    errors.push({ field: 'doctorId', message: 'Selected doctor does not exist' });
  }
  if (!payload.testId) errors.push({ field: 'testId', message: 'Test is required' });
  else if (!findById('labTests', payload.testId))
    errors.push({ field: 'testId', message: 'Selected test does not exist' });
  if (!LAB_PRIORITIES.includes(payload.priority))
    errors.push({ field: 'priority', message: 'Select a valid priority' });
  if (payload.notes && String(payload.notes).length > 500) {
    errors.push({ field: 'notes', message: 'Clinical notes must be at most 500 characters' });
  }
  return errors;
};

export const laboratoryHandlers = [
  http.get(apiUrl(`${BASE}/summary`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const days = Math.min(
      Math.max(Number(new URL(request.url).searchParams.get('days')) || 14, 7),
      60,
    );
    return ok(buildSummary(days), { message: 'Laboratory summary fetched' });
  }),

  http.get(apiUrl(`${BASE}/lookups`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    return ok(
      {
        patients: db.patients
          .map((patient) => ({
            id: patient.id,
            name: patient.name,
            age: patient.age,
            gender: patient.gender,
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        doctors: db.doctors.map((doctor) => ({
          id: doctor.id,
          name: doctor.name,
          departmentId: doctor.departmentId,
        })),
      },
      { message: 'Laboratory lookups fetched' },
    );
  }),

  // ---------- Orders ----------
  http.get(apiUrl(ORDERS), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const resultedOnly = searchParams.get('resulted') === 'true';
    const items = resultedOnly
      ? labOrders.filter((order) => RESULTED.includes(order.status))
      : labOrders;
    const { data, meta } = queryCollection(items, searchParams, {
      searchFields: ['id', 'patientName', 'patientId', 'testName', 'testCode', 'doctorName'],
      filterFields: ['status', 'priority', 'category', 'testId', 'patientId', 'doctorId'],
      dateField: 'orderedAt',
      defaultSort: { field: 'orderedAt', order: 'desc' },
    });
    return ok(data, { meta, message: 'Lab orders fetched successfully' });
  }),

  http.post(apiUrl(ORDERS), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const payload = await request.json();
    const errors = validateOrder(payload);
    if (errors.length) return validationError(errors);

    const patient = findById('patients', payload.patientId);
    const doctor = findById('doctors', payload.doctorId);
    const test = findById('labTests', payload.testId);
    const highest = labOrders.reduce(
      (max, order) => Math.max(max, Number(order.id.replace('LO-', '')) || 0),
      30000,
    );
    const now = new Date().toISOString();
    const order = {
      id: `LO-${highest + 1}`,
      patientId: patient.id,
      patientName: patient.name,
      patientAge: patient.age,
      patientGender: patient.gender,
      doctorId: doctor.id,
      doctorName: doctor.name,
      departmentName: doctor.departmentName,
      testId: test.id,
      testCode: test.code,
      testName: test.name,
      category: test.category,
      sampleType: test.sampleType,
      priority: payload.priority,
      status: LAB_STATUS.PENDING,
      orderedAt: now,
      sampleCollectedAt: null,
      completedAt: null,
      results: null,
      isCritical: false,
      resultNotes: null,
      reportedBy: null,
      cancelReason: null,
      notes: payload.notes?.trim() ?? '',
      price: test.price,
      createdAt: now,
    };
    labOrders.unshift(order);
    return ok(order, { status: 201, message: 'Lab order created successfully' });
  }),

  /** Workflow step: sample collected / processing started. */
  http.patch(apiUrl(`${ORDERS}/:id/status`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const order = findOrder(params.id);
    if (!order) return notFound('Lab order');
    const { status } = await request.json();
    if (status !== LAB_STATUS.PROCESSING) {
      return validationError([
        { field: 'status', message: 'Results and cancellations use their dedicated actions' },
      ]);
    }
    if (order.status !== LAB_STATUS.PENDING)
      return fail(409, 'Only pending orders can move to processing.');
    Object.assign(order, { status, sampleCollectedAt: new Date().toISOString() });
    return ok(order, { message: 'Lab order updated successfully' });
  }),

  http.post(apiUrl(`${ORDERS}/:id/result`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const order = findOrder(params.id);
    if (!order) return notFound('Lab order');
    if (!OPEN.includes(order.status))
      return fail(409, 'Results can only be entered for open orders.');
    const test = findById('labTests', order.testId);
    if (!test) return fail(409, 'The test for this order is no longer in the catalogue.');

    const payload = await request.json();
    const values = payload.values ?? {};
    const isMissing = (value) => value === '' || value == null || Number.isNaN(Number(value));
    // Field keys are the parameter keys, matching the flat result form.
    const errors = test.parameters
      .filter((parameter) => isMissing(values[parameter.key]))
      .map((parameter) => ({
        field: parameter.key,
        message: `${parameter.name} must be a number`,
      }));
    if (payload.notes && String(payload.notes).length > 1000) {
      errors.push({ field: 'notes', message: 'Notes must be at most 1000 characters' });
    }
    if (errors.length) return validationError(errors);

    const results = buildResults(test, values);
    const isCritical =
      Boolean(payload.critical) || results.some((result) => result.flag === 'critical');
    const now = new Date().toISOString();
    Object.assign(order, {
      results,
      isCritical,
      status: isCritical ? LAB_STATUS.CRITICAL : LAB_STATUS.COMPLETED,
      sampleCollectedAt: order.sampleCollectedAt ?? now,
      completedAt: now,
      resultNotes: payload.notes?.trim() || null,
      reportedBy: 'Laboratory',
    });
    return ok(order, { message: 'Lab result recorded successfully' });
  }),

  http.post(apiUrl(`${ORDERS}/:id/cancel`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const order = findOrder(params.id);
    if (!order) return notFound('Lab order');
    if (!OPEN.includes(order.status))
      return fail(409, 'Only pending or processing orders can be cancelled.');
    const payload = await request.json().catch(() => ({}));
    Object.assign(order, {
      status: LAB_STATUS.CANCELLED,
      cancelReason: payload?.reason?.trim() || 'Cancelled by user',
    });
    return ok(order, { message: 'Lab order cancelled successfully' });
  }),

  http.get(apiUrl(`${ORDERS}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const order = findOrder(params.id);
    if (!order) return notFound('Lab order');
    return ok(
      { ...order, test: findById('labTests', order.testId) ?? null },
      { message: 'Lab order fetched successfully' },
    );
  }),

  // ---------- Test catalogue ----------
  ...createCrudHandlers(TESTS, labTests, {
    entity: 'Lab test',
    idPrefix: 'LT-',
    idBase: 100,
    searchFields: ['name', 'code', 'category', 'sampleType'],
    filterFields: ['category', 'status'],
    defaultSort: { field: 'name', order: 'asc' },
    validate: (payload) => {
      const errors = [];
      if (!String(payload.name ?? '').trim())
        errors.push({ field: 'name', message: 'Test name is required' });
      if (!(Number(payload.price) >= 0))
        errors.push({ field: 'price', message: 'Price must be 0 or more' });
      return errors;
    },
  }),
];
