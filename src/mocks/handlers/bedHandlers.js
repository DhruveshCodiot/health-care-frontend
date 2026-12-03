import { http } from 'msw';
import { BED_STATUS } from '@/constants/status';
import { sortBy } from '@/utils/helpers';
import { WARDS } from '../data/departments';
import {
  admitPatient,
  decorateAdmission,
  findActiveAdmissionByBed,
  validateAdmission,
} from '../data/admissions';
import { db, findById } from '../db';
import {
  apiUrl,
  fail,
  isAuthorized,
  latency,
  notFound,
  ok,
  unauthorized,
  validationError,
} from '../utils';

const BASE = '/beds';
const ENTITY = 'Bed';
const STATUSES = Object.values(BED_STATUS);

/**
 * Housekeeping / operational transitions allowed through PATCH /beds/:id/status.
 * Occupancy is never set directly: it changes through admission, discharge and transfer.
 */
const ALLOWED_TRANSITIONS = {
  [BED_STATUS.AVAILABLE]: [BED_STATUS.RESERVED, BED_STATUS.CLEANING, BED_STATUS.MAINTENANCE],
  [BED_STATUS.RESERVED]: [BED_STATUS.AVAILABLE, BED_STATUS.CLEANING, BED_STATUS.MAINTENANCE],
  [BED_STATUS.CLEANING]: [BED_STATUS.AVAILABLE, BED_STATUS.MAINTENANCE],
  [BED_STATUS.MAINTENANCE]: [BED_STATUS.AVAILABLE, BED_STATUS.CLEANING],
  [BED_STATUS.OCCUPIED]: [],
};

const guard = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

/** Attach a light summary of the active admission so the bed panel can show clinical context. */
const decorateBed = (bed) => {
  const admission = bed.status === BED_STATUS.OCCUPIED ? findActiveAdmissionByBed(bed.id) : null;
  return {
    ...bed,
    admission: admission
      ? {
          id: admission.id,
          doctorName: admission.doctorName,
          diagnosis: admission.diagnosis,
          reason: admission.reason,
          admissionType: admission.admissionType,
          admittedAt: admission.admittedAt,
        }
      : null,
  };
};

const countByStatus = (beds) =>
  STATUSES.reduce(
    (acc, status) => ({ ...acc, [status]: beds.filter((bed) => bed.status === status).length }),
    {},
  );

const buildSummary = () => {
  const totals = countByStatus(db.beds);
  const wardKeys = [...new Set(db.beds.map((bed) => bed.wardKey))];
  const byWard = wardKeys
    .map((wardKey) => {
      const wardBeds = db.beds.filter((bed) => bed.wardKey === wardKey);
      const counts = countByStatus(wardBeds);
      const ward = WARDS.find((item) => item.key === wardKey);
      return {
        wardKey,
        ward: wardBeds[0].ward,
        departmentId: ward?.departmentId ?? wardBeds[0].departmentId,
        departmentName: wardBeds[0].departmentName,
        total: wardBeds.length,
        ...counts,
        occupancyRate: Math.round((counts[BED_STATUS.OCCUPIED] / wardBeds.length) * 100),
      };
    })
    .sort((a, b) => a.ward.localeCompare(b.ward));

  return {
    total: db.beds.length,
    ...totals,
    occupancyRate: db.beds.length
      ? Math.round((totals[BED_STATUS.OCCUPIED] / db.beds.length) * 100)
      : 0,
    byWard,
    types: [...new Set(db.beds.map((bed) => bed.type))].sort(),
  };
};

/**
 * Bed list. The bed map needs every bed in a ward at once, so `limit` may go up to 1000
 * (the generic helper caps at 200).
 */
const listBeds = (searchParams) => {
  let result = db.beds;
  const search = searchParams.get('search')?.trim().toLowerCase();
  if (search) {
    result = result.filter((bed) =>
      [bed.number, bed.room, bed.ward, bed.patientName, bed.patientId].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(search),
      ),
    );
  }
  ['status', 'departmentId', 'wardKey', 'type'].forEach((field) => {
    const value = searchParams.get(field);
    if (value) result = result.filter((bed) => String(bed[field]) === value);
  });
  result = sortBy(
    result,
    searchParams.get('sortBy') ?? 'number',
    searchParams.get('sortOrder') ?? 'asc',
  );

  const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 50, 1), 1000);
  const total = result.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(Number(searchParams.get('page')) || 1, 1), totalPages);
  return {
    data: result.slice((page - 1) * limit, page * limit).map(decorateBed),
    meta: { page, limit, total, totalPages },
  };
};

export const bedHandlers = [
  http.get(apiUrl(`${BASE}/summary`), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    return ok(buildSummary(), { message: 'Bed summary fetched' });
  }),

  http.get(apiUrl(BASE), async ({ request }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const { data, meta } = listBeds(new URL(request.url).searchParams);
    return ok(data, { meta, message: 'Bed list fetched successfully' });
  }),

  http.get(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const bed = findById('beds', params.id);
    return bed ? ok(decorateBed(bed), { message: 'Bed fetched successfully' }) : notFound(ENTITY);
  }),

  http.patch(apiUrl(`${BASE}/:id/status`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const bed = findById('beds', params.id);
    if (!bed) return notFound(ENTITY);
    const { status, note } = await request.json();

    if (!STATUSES.includes(status))
      return validationError([{ field: 'status', message: 'Select a valid bed status' }]);
    if (bed.status === BED_STATUS.OCCUPIED) {
      return fail(409, 'This bed is occupied. Discharge or transfer the patient to release it.');
    }
    if (status === BED_STATUS.OCCUPIED) {
      return validationError([
        { field: 'status', message: 'Assign a patient to mark a bed as occupied' },
      ]);
    }
    if (!ALLOWED_TRANSITIONS[bed.status].includes(status)) {
      return fail(409, `A bed cannot move from ${bed.status} to ${status}.`);
    }

    const now = new Date().toISOString();
    Object.assign(bed, {
      status,
      statusNote: note?.trim() || null,
      updatedAt: now,
      ...(bed.status === BED_STATUS.CLEANING && status === BED_STATUS.AVAILABLE
        ? { lastCleanedAt: now }
        : {}),
    });
    return ok(decorateBed(bed), { message: 'Bed status updated successfully' });
  }),

  /** Allocate a free (or reserved) bed to a patient - creates the admission in one step. */
  http.post(apiUrl(`${BASE}/:id/assign`), async ({ request, params }) => {
    const denied = await guard(request);
    if (denied) return denied;
    const bed = findById('beds', params.id);
    if (!bed) return notFound(ENTITY);
    if (![BED_STATUS.AVAILABLE, BED_STATUS.RESERVED].includes(bed.status)) {
      return fail(409, 'Only available or reserved beds can be assigned.');
    }
    const payload = { ...(await request.json()), bedId: bed.id, departmentId: bed.departmentId };
    const errors = validateAdmission(payload);
    if (errors.length) return validationError(errors);
    const admission = admitPatient(payload);
    return ok(
      { bed: decorateBed(bed), admission: decorateAdmission(admission) },
      { status: 201, message: 'Patient assigned to bed successfully' },
    );
  }),
];
