import { http } from 'msw';
import { ADMISSION_STATUS } from '@/constants/status';
import { isSameDay } from '@/utils/formatDate';
import { createCrudHandlers } from '../crud';
import {
  admissionTransfers,
  admissions,
  admitPatient,
  buildAdmissionLookups,
  decorateAdmission,
  dischargeAdmission,
  lengthOfStayDays,
  transferAdmission,
  validateAdmission,
  validateDischarge,
  validateTransfer,
} from '../data/admissions';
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

const BASE = '/admissions';
const ENTITY = 'Admission';

const LIST_OPTIONS = {
  searchFields: ['id', 'patientName', 'patientId', 'bedNumber', 'diagnosis', 'doctorName'],
  filterFields: ['status', 'departmentId', 'doctorId', 'admissionType', 'bedId', 'patientId'],
  dateField: 'admittedAt',
  defaultSort: { field: 'admittedAt', order: 'desc' },
};

const findAdmission = (id) => admissions.find((admission) => admission.id === id);

const guard = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

const buildSummary = () => {
  const now = Date.now();
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
  const current = admissions.filter((admission) => admission.status === ADMISSION_STATUS.ADMITTED);
  const recentDischarges = admissions.filter(
    (admission) =>
      admission.status === ADMISSION_STATUS.DISCHARGED &&
      new Date(admission.dischargedAt) >= thirtyDaysAgo,
  );
  const totalStay = recentDischarges.reduce(
    (sum, admission) => sum + lengthOfStayDays(admission, now),
    0,
  );

  return {
    currentInpatients: current.length,
    admissionsToday: admissions.filter((admission) => isSameDay(admission.admittedAt, now)).length,
    dischargesToday: admissions.filter(
      (admission) => admission.dischargedAt && isSameDay(admission.dischargedAt, now),
    ).length,
    transfersToday: admissionTransfers.filter((transfer) => isSameDay(transfer.transferredAt, now))
      .length,
    emergencyInpatients: current.filter((admission) => admission.admissionType === 'emergency')
      .length,
    averageLengthOfStay: recentDischarges.length
      ? Math.round((totalStay / recentDischarges.length) * 10) / 10
      : 0,
  };
};

export const admissionHandlers = [
  http.get(apiUrl(`${BASE}/summary`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    return ok(buildSummary(), { message: 'Admission summary fetched' });
  }),

  http.get(apiUrl(`${BASE}/lookups`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    return ok(buildAdmissionLookups(), { message: 'Admission lookups fetched' });
  }),

  http.get(apiUrl(`${BASE}/transfers`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const { data, meta } = queryCollection(admissionTransfers, searchParams, {
      searchFields: ['id', 'patientName', 'admissionId', 'fromBedNumber', 'toBedNumber', 'reason'],
      filterFields: ['toDepartmentId', 'fromDepartmentId', 'admissionId'],
      dateField: 'transferredAt',
      defaultSort: { field: 'transferredAt', order: 'desc' },
    });
    return ok(data, { meta, message: 'Transfers fetched successfully' });
  }),

  http.get(apiUrl(BASE), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const { data, meta } = queryCollection(
      admissions.map(decorateAdmission),
      searchParams,
      LIST_OPTIONS,
    );
    return ok(data, { meta, message: 'Admission list fetched successfully' });
  }),

  http.post(apiUrl(BASE), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const payload = await request.json();
    const errors = validateAdmission(payload);
    if (errors.length) return validationError(errors);
    return ok(decorateAdmission(admitPatient(payload)), {
      status: 201,
      message: 'Patient admitted successfully',
    });
  }),

  http.post(apiUrl(`${BASE}/:id/discharge`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const admission = findAdmission(params.id);
    if (!admission) return notFound(ENTITY);
    if (admission.status !== ADMISSION_STATUS.ADMITTED) {
      return fail(409, 'Only active admissions can be discharged.');
    }
    const payload = await request.json();
    const errors = validateDischarge(admission, payload);
    if (errors.length) return validationError(errors);
    return ok(decorateAdmission(dischargeAdmission(admission, payload)), {
      message: 'Patient discharged successfully',
    });
  }),

  http.post(apiUrl(`${BASE}/:id/transfer`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const admission = findAdmission(params.id);
    if (!admission) return notFound(ENTITY);
    if (admission.status !== ADMISSION_STATUS.ADMITTED) {
      return fail(409, 'Only active admissions can be transferred.');
    }
    const payload = await request.json();
    const errors = validateTransfer(admission, payload);
    if (errors.length) return validationError(errors);
    const result = transferAdmission(admission, payload);
    return ok(
      { admission: decorateAdmission(result.admission), transfer: result.transfer },
      { message: 'Patient transferred successfully' },
    );
  }),

  http.get(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const admission = findAdmission(params.id);
    return admission
      ? ok(decorateAdmission(admission), { message: 'Admission fetched successfully' })
      : notFound(ENTITY);
  }),

  // Generic update/delete (clinical notes edits). Creation goes through the custom POST above.
  ...createCrudHandlers(BASE, admissions, {
    entity: ENTITY,
    idPrefix: 'ADM-',
    idBase: 2000,
    ...LIST_OPTIONS,
    validate: (payload, existing) => {
      if (!existing) return validateAdmission(payload);
      const errors = [];
      if (payload.reason !== undefined && !String(payload.reason).trim()) {
        errors.push({ field: 'reason', message: 'Reason for admission is required' });
      }
      return errors;
    },
    // Only clinical text fields are editable through PUT/PATCH; placement changes use /transfer.
    prepare: (payload, existing) =>
      existing
        ? {
            reason: payload.reason ?? existing.reason,
            diagnosis: payload.diagnosis ?? existing.diagnosis,
          }
        : payload,
  }),
];
