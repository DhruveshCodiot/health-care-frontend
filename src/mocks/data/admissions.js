import { ADMISSION_STATUS, BED_STATUS, PATIENT_STATUS } from '@/constants/status';
import { db, findById } from '../db';
import { createRandom } from '../random';

/**
 * Inpatient admissions, discharges and ward transfers.
 *
 * Active admissions are derived from the occupied beds in `db.beds`, so bed occupancy and the
 * inpatient census always agree. The helpers at the bottom are the mock "domain service" shared by
 * the admission and bed handlers (admitting, discharging and transferring keep `db.beds` in sync).
 */
const rnd = createRandom(5150);

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const ADMISSION_TYPES = ['emergency', 'elective', 'transfer'];
export const DISCHARGE_CONDITIONS = ['improved', 'stable', 'referred', 'against_advice'];
const ACTIVE_PATIENT_STATUSES = [
  PATIENT_STATUS.ADMITTED,
  PATIENT_STATUS.CRITICAL,
  PATIENT_STATUS.UNDER_OBSERVATION,
];

/** [reason for admission, working diagnosis] per department. */
const CLINICAL_PROFILES = {
  'DEP-01': [
    ['Acute chest pain', 'Acute coronary syndrome (rule out)'],
    ['Road traffic accident', 'Polytrauma'],
    ['High-grade fever with rigors', 'Sepsis'],
    ['Severe epigastric pain', 'Acute pancreatitis'],
  ],
  'DEP-02': [
    ['Exertional chest pain', 'Unstable angina'],
    ['Palpitations and dizziness', 'Atrial fibrillation with rapid ventricular rate'],
    ['Progressive breathlessness', 'Congestive heart failure'],
    ['Planned coronary angioplasty', 'Coronary artery disease'],
  ],
  'DEP-03': [
    ['Sudden left-sided weakness', 'Acute ischemic stroke'],
    ['Recurrent seizures', 'Breakthrough epileptic seizures'],
    ['Thunderclap headache', 'Subarachnoid hemorrhage (rule out)'],
  ],
  'DEP-04': [
    ['Right lower abdominal pain', 'Acute appendicitis'],
    ['Planned hernia repair', 'Right inguinal hernia'],
    ['Recurrent biliary colic', 'Symptomatic cholelithiasis'],
  ],
  'DEP-05': [
    ['Fever and dehydration', 'Acute gastroenteritis'],
    ['Wheezing and breathlessness', 'Acute asthma exacerbation'],
    ['Neonatal jaundice', 'Neonatal hyperbilirubinemia'],
  ],
  'DEP-06': [
    ['Fall with hip pain', 'Neck of femur fracture'],
    ['Planned knee replacement', 'Osteoarthritis of the knee'],
    ['Back pain with radiculopathy', 'Lumbar disc prolapse'],
  ],
  'DEP-07': [
    ['Acute respiratory failure', 'ARDS'],
    ['Post-operative monitoring', 'Status post CABG'],
    ['Hypotension and confusion', 'Septic shock'],
  ],
  'DEP-08': [
    ['Uncontrolled blood sugar', 'Diabetic ketoacidosis'],
    ['Productive cough and fever', 'Community-acquired pneumonia'],
    ['Generalised weakness', 'Severe anemia'],
    ['Bilateral leg swelling', 'Chronic kidney disease with fluid overload'],
  ],
};

const DISCHARGE_SUMMARIES = [
  'Clinically stable. Vitals within normal limits. Discharged on oral medication.',
  'Symptoms resolved. Tolerating diet. Advised rest and medication adherence.',
  'Post-procedure recovery uneventful. Wound healthy. Sutures to be removed at follow-up.',
  'Improved with IV therapy. Switched to oral therapy. Review results at follow-up.',
];

const TRANSFER_REASONS = [
  'Requires specialist care',
  'Step-down from intensive care',
  'Escalation to intensive monitoring',
  'Post-operative transfer',
  'Bed reallocation',
];

const doctorsFor = (departmentId) => {
  const inDepartment = db.doctors.filter((doctor) => doctor.departmentId === departmentId);
  return inDepartment.length ? inDepartment : db.doctors;
};

const departmentsWithBeds = () => db.departments.filter((department) => department.totalBeds > 0);

const profileFor = (departmentId) =>
  rnd.pick(CLINICAL_PROFILES[departmentId] ?? CLINICAL_PROFILES['DEP-08']);

/** A timestamp earlier today (never in the future). */
const earlierToday = (hour) => {
  const now = new Date();
  const date = new Date(now);
  date.setHours(hour, rnd.pick([0, 15, 30, 45]), 0, 0);
  return (date > now ? new Date(now.getTime() - rnd.int(5, 90) * 60 * 1000) : date).toISOString();
};

const patientSnapshot = (patientId, fallbackName) => {
  const patient = findById('patients', patientId);
  return {
    patientId,
    patientName: patient?.name ?? fallbackName,
    patientGender: patient?.gender ?? null,
    patientAge: patient?.age ?? null,
  };
};

/**
 * Seeded "today" occupancy can carry a later-today hour; clamp it to the past and keep the bed's
 * `occupiedSince` aligned so the admission date is always valid.
 */
const admittedAtFor = (bed) => {
  const seeded = bed.occupiedSince
    ? new Date(bed.occupiedSince)
    : new Date(Date.now() - rnd.int(1, 6) * DAY_MS);
  const admittedAt =
    seeded.getTime() > Date.now() ? new Date(Date.now() - rnd.int(20, 240) * 60 * 1000) : seeded;
  bed.occupiedSince = admittedAt.toISOString();
  return bed.occupiedSince;
};

// ---------- Active admissions: one per occupied bed ----------
const active = db.beds
  .filter((bed) => bed.status === BED_STATUS.OCCUPIED && bed.patientId)
  .map((bed) => {
    const doctor = rnd.pick(doctorsFor(bed.departmentId));
    const [reason, diagnosis] = profileFor(bed.departmentId);
    return {
      ...patientSnapshot(bed.patientId, bed.patientName),
      departmentId: bed.departmentId,
      departmentName: bed.departmentName,
      doctorId: doctor.id,
      doctorName: doctor.name,
      bedId: bed.id,
      bedNumber: bed.number,
      ward: bed.ward,
      admissionType:
        bed.departmentId === 'DEP-01'
          ? 'emergency'
          : rnd.weighted([
              ['emergency', 4],
              ['elective', 4],
              ['transfer', 1],
            ]),
      reason,
      diagnosis,
      admittedAt: admittedAtFor(bed),
      status: ADMISSION_STATUS.ADMITTED,
      dischargedAt: null,
      dischargeSummary: null,
      dischargeCondition: null,
      followUpDate: null,
    };
  });

// ---------- Discharged admissions (last ~6 weeks, several today) ----------
const dischargeCandidates = db.patients.filter(
  (patient) => !ACTIVE_PATIENT_STATUSES.includes(patient.status),
);

const discharged = Array.from({ length: 96 }, (_, index) => {
  const department = rnd.pick(departmentsWithBeds());
  const departmentBeds = db.beds.filter((bed) => bed.departmentId === department.id);
  const bed = rnd.pick(departmentBeds);
  const patient = rnd.pick(dischargeCandidates);
  const doctor = rnd.pick(doctorsFor(department.id));
  const [reason, diagnosis] = profileFor(department.id);
  const lengthOfStay = rnd.weighted([
    [rnd.int(1, 3), 5],
    [rnd.int(4, 7), 3],
    [rnd.int(8, 16), 1],
  ]);
  const dischargedAt =
    index < 7
      ? earlierToday(rnd.int(8, 13))
      : new Date(Date.now() - rnd.float(1, 42) * DAY_MS).toISOString();
  const admittedAt = new Date(
    new Date(dischargedAt).getTime() - (lengthOfStay * DAY_MS + rnd.int(1, 20) * HOUR_MS),
  );
  const followUp = new Date(new Date(dischargedAt).getTime() + rnd.pick([7, 10, 14, 30]) * DAY_MS);
  return {
    ...patientSnapshot(patient.id, patient.name),
    departmentId: department.id,
    departmentName: department.name,
    doctorId: doctor.id,
    doctorName: doctor.name,
    bedId: bed.id,
    bedNumber: bed.number,
    ward: bed.ward,
    admissionType: rnd.weighted([
      ['emergency', 4],
      ['elective', 5],
      ['transfer', 1],
    ]),
    reason,
    diagnosis,
    admittedAt: admittedAt.toISOString(),
    status: ADMISSION_STATUS.DISCHARGED,
    dischargedAt,
    dischargeSummary: rnd.pick(DISCHARGE_SUMMARIES),
    dischargeCondition: rnd.weighted([
      ['improved', 6],
      ['stable', 3],
      ['referred', 0.6],
      ['against_advice', 0.3],
    ]),
    followUpDate: followUp.toISOString().slice(0, 10),
  };
});

/** Ids are assigned chronologically so the newest admission has the highest number. */
export const admissions = [...active, ...discharged]
  .sort((a, b) => new Date(a.admittedAt) - new Date(b.admittedAt))
  .map((admission, index) => ({
    id: `ADM-${2001 + index}`,
    ...admission,
    createdAt: admission.admittedAt,
    updatedAt: admission.dischargedAt ?? admission.admittedAt,
  }))
  .reverse();

// ---------- Ward transfers ----------
const transferable = admissions.filter(
  (admission) =>
    admission.status === ADMISSION_STATUS.ADMITTED &&
    Date.now() - new Date(admission.admittedAt) > DAY_MS,
);

export const admissionTransfers = rnd
  .sample(transferable, 18)
  .map((admission) => {
    const from = rnd.pick(
      departmentsWithBeds().filter((department) => department.id !== admission.departmentId),
    );
    const fromBed = rnd.pick(db.beds.filter((bed) => bed.departmentId === from.id));
    const admittedMs = new Date(admission.admittedAt).getTime();
    const transferredAt = new Date(
      admittedMs + rnd.float(0.2, 0.9) * (Date.now() - admittedMs),
    ).toISOString();
    return {
      admissionId: admission.id,
      patientId: admission.patientId,
      patientName: admission.patientName,
      fromDepartmentId: from.id,
      fromDepartmentName: from.name,
      fromBedId: fromBed.id,
      fromBedNumber: fromBed.number,
      toDepartmentId: admission.departmentId,
      toDepartmentName: admission.departmentName,
      toBedId: admission.bedId,
      toBedNumber: admission.bedNumber,
      reason: rnd.pick(TRANSFER_REASONS),
      transferredAt,
    };
  })
  .sort((a, b) => new Date(a.transferredAt) - new Date(b.transferredAt))
  .map((transfer, index) => ({
    id: `TRF-${301 + index}`,
    ...transfer,
    createdAt: transfer.transferredAt,
  }))
  .reverse();

db.admissions = admissions;
db.admissionTransfers = admissionTransfers;

// =====================================================================================
// Domain helpers shared by admission + bed handlers
// =====================================================================================

const isValidDate = (value) => Boolean(value) && !Number.isNaN(new Date(value).getTime());

export const lengthOfStayDays = (admission, now = Date.now()) => {
  const end = admission.dischargedAt ? new Date(admission.dischargedAt).getTime() : now;
  return Math.max(
    0,
    Math.round(((end - new Date(admission.admittedAt).getTime()) / DAY_MS) * 10) / 10,
  );
};

export const decorateAdmission = (admission) => ({
  ...admission,
  lengthOfStay: lengthOfStayDays(admission),
});

export const findActiveAdmissionByBed = (bedId) =>
  admissions.find(
    (admission) => admission.bedId === bedId && admission.status === ADMISSION_STATUS.ADMITTED,
  );

export const findActiveAdmissionByPatient = (patientId) =>
  admissions.find(
    (admission) =>
      admission.patientId === patientId && admission.status === ADMISSION_STATUS.ADMITTED,
  );

const occupyBed = (bed, admission) => {
  Object.assign(bed, {
    status: BED_STATUS.OCCUPIED,
    patientId: admission.patientId,
    patientName: admission.patientName,
    occupiedSince: admission.admittedAt,
  });
};

/** A vacated bed always goes to housekeeping before it can be reassigned. */
const vacateBed = (bedId) => {
  const bed = findById('beds', bedId);
  if (!bed) return;
  Object.assign(bed, {
    status: BED_STATUS.CLEANING,
    patientId: null,
    patientName: null,
    occupiedSince: null,
  });
};

const setPatientStatus = (patientId, status, admittedAt = null) => {
  const patient = findById('patients', patientId);
  if (patient) Object.assign(patient, { status, admittedAt, updatedAt: new Date().toISOString() });
};

/** A bed can be allocated when it is free or held for this admission. */
const isAllocatable = (bed) => [BED_STATUS.AVAILABLE, BED_STATUS.RESERVED].includes(bed.status);

const validateBed = (bedId, departmentId, errors, field = 'bedId') => {
  const bed = findById('beds', bedId);
  if (!bedId) errors.push({ field, message: 'Bed is required' });
  else if (!bed) errors.push({ field, message: 'Selected bed does not exist' });
  else if (departmentId && bed.departmentId !== departmentId) {
    errors.push({ field, message: 'Bed does not belong to the selected department' });
  } else if (!isAllocatable(bed))
    errors.push({ field, message: 'Selected bed is no longer available' });
  return bed;
};

/** Server-side validation for a new admission. Returns `[{ field, message }]`. */
export const validateAdmission = (payload = {}) => {
  const errors = [];
  const patient = findById('patients', payload.patientId);
  if (!payload.patientId) errors.push({ field: 'patientId', message: 'Patient is required' });
  else if (!patient)
    errors.push({ field: 'patientId', message: 'Selected patient does not exist' });
  else if (findActiveAdmissionByPatient(patient.id)) {
    errors.push({ field: 'patientId', message: 'Patient already has an active admission' });
  }

  if (!payload.departmentId)
    errors.push({ field: 'departmentId', message: 'Department is required' });
  else if (!findById('departments', payload.departmentId)) {
    errors.push({ field: 'departmentId', message: 'Selected department does not exist' });
  }

  if (!payload.doctorId)
    errors.push({ field: 'doctorId', message: 'Attending doctor is required' });
  else if (!findById('doctors', payload.doctorId)) {
    errors.push({ field: 'doctorId', message: 'Selected doctor does not exist' });
  }

  validateBed(payload.bedId, payload.departmentId, errors);

  if (!isValidDate(payload.admittedAt))
    errors.push({ field: 'admittedAt', message: 'Admission date is required' });
  else if (new Date(payload.admittedAt).getTime() > Date.now() + HOUR_MS) {
    errors.push({ field: 'admittedAt', message: 'Admission date cannot be in the future' });
  }

  if (!ADMISSION_TYPES.includes(payload.admissionType)) {
    errors.push({ field: 'admissionType', message: 'Select a valid admission type' });
  }
  if (!payload.reason?.trim())
    errors.push({ field: 'reason', message: 'Reason for admission is required' });
  return errors;
};

/** Create the admission and occupy the bed. Call after `validateAdmission`. */
export const admitPatient = (payload) => {
  const bed = findById('beds', payload.bedId);
  const doctor = findById('doctors', payload.doctorId);
  const department = findById('departments', payload.departmentId);
  const patient = findById('patients', payload.patientId);
  const now = new Date().toISOString();
  const highest = admissions.reduce(
    (max, item) => Math.max(max, Number(item.id.replace('ADM-', '')) || 0),
    2000,
  );

  const admission = {
    id: `ADM-${highest + 1}`,
    ...patientSnapshot(patient.id, patient.name),
    departmentId: department.id,
    departmentName: department.name,
    doctorId: doctor.id,
    doctorName: doctor.name,
    bedId: bed.id,
    bedNumber: bed.number,
    ward: bed.ward,
    admissionType: payload.admissionType,
    reason: payload.reason.trim(),
    diagnosis: payload.diagnosis?.trim() || null,
    admittedAt: new Date(payload.admittedAt).toISOString(),
    status: ADMISSION_STATUS.ADMITTED,
    dischargedAt: null,
    dischargeSummary: null,
    dischargeCondition: null,
    followUpDate: null,
    createdAt: now,
    updatedAt: now,
  };
  admissions.unshift(admission);
  occupyBed(bed, admission);
  setPatientStatus(patient.id, PATIENT_STATUS.ADMITTED, admission.admittedAt);
  return admission;
};

export const validateDischarge = (admission, payload = {}) => {
  const errors = [];
  if (!isValidDate(payload.dischargedAt)) {
    errors.push({ field: 'dischargedAt', message: 'Discharge date is required' });
  } else {
    const dischargedAt = new Date(payload.dischargedAt).getTime();
    if (dischargedAt < new Date(admission.admittedAt).getTime()) {
      errors.push({
        field: 'dischargedAt',
        message: 'Discharge date cannot be before the admission date',
      });
    } else if (dischargedAt > Date.now() + HOUR_MS) {
      errors.push({ field: 'dischargedAt', message: 'Discharge date cannot be in the future' });
    }
  }
  if (!payload.summary?.trim() || payload.summary.trim().length < 10) {
    errors.push({ field: 'summary', message: 'Discharge summary must be at least 10 characters' });
  }
  if (payload.condition && !DISCHARGE_CONDITIONS.includes(payload.condition)) {
    errors.push({ field: 'condition', message: 'Select a valid condition at discharge' });
  }
  if (payload.followUpDate) {
    if (!isValidDate(payload.followUpDate)) {
      errors.push({ field: 'followUpDate', message: 'Enter a valid follow-up date' });
    } else if (
      isValidDate(payload.dischargedAt) &&
      payload.followUpDate < String(payload.dischargedAt).slice(0, 10)
    ) {
      errors.push({ field: 'followUpDate', message: 'Follow-up must be after the discharge date' });
    }
  }
  return errors;
};

export const dischargeAdmission = (admission, payload) => {
  Object.assign(admission, {
    status: ADMISSION_STATUS.DISCHARGED,
    dischargedAt: new Date(payload.dischargedAt).toISOString(),
    dischargeSummary: payload.summary.trim(),
    dischargeCondition: payload.condition || null,
    followUpDate: payload.followUpDate || null,
    updatedAt: new Date().toISOString(),
  });
  vacateBed(admission.bedId);
  if (!findActiveAdmissionByPatient(admission.patientId)) {
    setPatientStatus(admission.patientId, PATIENT_STATUS.DISCHARGED);
  }
  return admission;
};

export const validateTransfer = (admission, payload = {}) => {
  const errors = [];
  if (!payload.departmentId)
    errors.push({ field: 'departmentId', message: 'Target department is required' });
  else if (!findById('departments', payload.departmentId)) {
    errors.push({ field: 'departmentId', message: 'Selected department does not exist' });
  }
  if (payload.bedId && payload.bedId === admission.bedId) {
    errors.push({ field: 'bedId', message: 'Patient is already in this bed' });
  } else {
    validateBed(payload.bedId, payload.departmentId, errors);
  }
  if (payload.doctorId && !findById('doctors', payload.doctorId)) {
    errors.push({ field: 'doctorId', message: 'Selected doctor does not exist' });
  }
  if (!payload.reason?.trim())
    errors.push({ field: 'reason', message: 'Reason for transfer is required' });
  return errors;
};

export const transferAdmission = (admission, payload) => {
  const bed = findById('beds', payload.bedId);
  const department = findById('departments', payload.departmentId);
  const doctor = payload.doctorId ? findById('doctors', payload.doctorId) : null;
  const now = new Date().toISOString();
  const highest = admissionTransfers.reduce(
    (max, item) => Math.max(max, Number(item.id.replace('TRF-', '')) || 0),
    300,
  );

  const transfer = {
    id: `TRF-${highest + 1}`,
    admissionId: admission.id,
    patientId: admission.patientId,
    patientName: admission.patientName,
    fromDepartmentId: admission.departmentId,
    fromDepartmentName: admission.departmentName,
    fromBedId: admission.bedId,
    fromBedNumber: admission.bedNumber,
    toDepartmentId: department.id,
    toDepartmentName: department.name,
    toBedId: bed.id,
    toBedNumber: bed.number,
    reason: payload.reason.trim(),
    transferredAt: now,
    createdAt: now,
  };

  vacateBed(admission.bedId);
  Object.assign(admission, {
    departmentId: department.id,
    departmentName: department.name,
    bedId: bed.id,
    bedNumber: bed.number,
    ward: bed.ward,
    ...(doctor ? { doctorId: doctor.id, doctorName: doctor.name } : {}),
    updatedAt: now,
  });
  occupyBed(bed, { ...admission, admittedAt: now });
  admissionTransfers.unshift(transfer);
  return { admission, transfer };
};

/** `{ id, name }` lookups for admission forms. Only patients without an active admission are eligible. */
export const buildAdmissionLookups = () => {
  const activePatientIds = new Set(
    admissions
      .filter((admission) => admission.status === ADMISSION_STATUS.ADMITTED)
      .map((a) => a.patientId),
  );
  return {
    patients: db.patients
      .filter((patient) => !activePatientIds.has(patient.id))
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
      specialization: doctor.specialization,
    })),
    departments: departmentsWithBeds().map((department) => ({
      id: department.id,
      name: department.name,
    })),
  };
};
