import { LAB_STATUS } from '@/constants/status';
import { db } from '../db';
import { createRandom, daysFromNow } from '../random';

/**
 * Laboratory test catalogue and orders. Results carry reference ranges so the UI can flag
 * abnormal and critical values.
 */
const rnd = createRandom(3141);

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

export const LAB_PRIORITIES = ['routine', 'urgent', 'stat'];

/** p(key, name, unit, low, high, criticalLow, criticalHigh, decimals) */
const p = (key, name, unit, low, high, criticalLow = null, criticalHigh = null, decimals = 1) => ({
  key,
  name,
  unit,
  low,
  high,
  criticalLow,
  criticalHigh,
  decimals,
});

const CATALOG = [
  [
    'CBC',
    'Complete Blood Count',
    'Hematology',
    'Whole blood (EDTA)',
    4,
    18,
    [
      p('hb', 'Hemoglobin', 'g/dL', 12, 17.5, 7, 20),
      p('wbc', 'WBC count', '×10⁹/L', 4, 11, 2, 30),
      p('plt', 'Platelets', '×10⁹/L', 150, 450, 50, 1000, 0),
    ],
  ],
  [
    'ESR',
    'Erythrocyte Sedimentation Rate',
    'Hematology',
    'Whole blood (EDTA)',
    2,
    8,
    [p('esr', 'ESR', 'mm/hr', 0, 20, null, 100, 0)],
  ],
  [
    'PT-INR',
    'Prothrombin Time / INR',
    'Hematology',
    'Citrated plasma',
    3,
    22,
    [
      p('pt', 'Prothrombin time', 'sec', 11, 13.5, null, 30),
      p('inr', 'INR', '', 0.8, 1.2, null, 5),
    ],
  ],
  [
    'BMP',
    'Basic Metabolic Panel',
    'Biochemistry',
    'Serum',
    4,
    32,
    [
      p('na', 'Sodium', 'mmol/L', 135, 145, 120, 160, 0),
      p('k', 'Potassium', 'mmol/L', 3.5, 5.1, 2.5, 6.0),
      p('glu', 'Glucose (fasting)', 'mg/dL', 70, 100, 40, 400, 0),
      p('cr', 'Creatinine', 'mg/dL', 0.6, 1.3, null, 5),
    ],
  ],
  [
    'LFT',
    'Liver Function Test',
    'Biochemistry',
    'Serum',
    6,
    28,
    [
      p('alt', 'ALT', 'U/L', 7, 56, null, 1000, 0),
      p('ast', 'AST', 'U/L', 10, 40, null, 1000, 0),
      p('bil', 'Total bilirubin', 'mg/dL', 0.1, 1.2, null, 15),
      p('alb', 'Albumin', 'g/dL', 3.5, 5.0, 1.5, null),
    ],
  ],
  [
    'LIPID',
    'Lipid Profile',
    'Biochemistry',
    'Serum',
    6,
    26,
    [
      p('tc', 'Total cholesterol', 'mg/dL', 125, 200, null, null, 0),
      p('ldl', 'LDL cholesterol', 'mg/dL', 0, 130, null, null, 0),
      p('hdl', 'HDL cholesterol', 'mg/dL', 40, 90, null, null, 0),
      p('tg', 'Triglycerides', 'mg/dL', 0, 150, null, 1000, 0),
    ],
  ],
  [
    'HBA1C',
    'Glycated Hemoglobin (HbA1c)',
    'Biochemistry',
    'Whole blood (EDTA)',
    24,
    30,
    [p('a1c', 'HbA1c', '%', 4, 5.6, null, 14)],
  ],
  [
    'RFT',
    'Renal Function Test',
    'Biochemistry',
    'Serum',
    6,
    30,
    [
      p('urea', 'Blood urea', 'mg/dL', 15, 40, null, 200, 0),
      p('cr', 'Creatinine', 'mg/dL', 0.6, 1.3, null, 5),
      p('ua', 'Uric acid', 'mg/dL', 3.4, 7, null, 13),
    ],
  ],
  [
    'TROP',
    'Troponin I (hs)',
    'Cardiac Markers',
    'Serum',
    1,
    45,
    [p('tni', 'Troponin I', 'ng/L', 0, 34, null, 100, 0)],
  ],
  [
    'BNP',
    'NT-proBNP',
    'Cardiac Markers',
    'Serum',
    2,
    60,
    [p('bnp', 'NT-proBNP', 'pg/mL', 0, 125, null, 5000, 0)],
  ],
  [
    'CKMB',
    'CK-MB',
    'Cardiac Markers',
    'Serum',
    2,
    35,
    [p('ckmb', 'CK-MB', 'U/L', 0, 25, null, 100, 0)],
  ],
  [
    'TSH',
    'Thyroid Stimulating Hormone',
    'Endocrinology',
    'Serum',
    24,
    24,
    [p('tsh', 'TSH', 'mIU/L', 0.4, 4.0, null, 50, 2)],
  ],
  [
    'T3T4',
    'Free T3 / Free T4',
    'Endocrinology',
    'Serum',
    24,
    36,
    [p('ft3', 'Free T3', 'pg/mL', 2.3, 4.2), p('ft4', 'Free T4', 'ng/dL', 0.8, 1.8)],
  ],
  [
    'CRP',
    'C-Reactive Protein',
    'Immunology',
    'Serum',
    3,
    20,
    [p('crp', 'CRP', 'mg/L', 0, 10, null, 200)],
  ],
  [
    'HIV',
    'HIV 1 & 2 Antibody',
    'Immunology',
    'Serum',
    24,
    25,
    [p('hivi', 'Index value', 'S/CO', 0, 0.9, null, null, 2)],
  ],
  [
    'UA',
    'Urinalysis',
    'Urinalysis',
    'Urine (mid-stream)',
    2,
    12,
    [
      p('sg', 'Specific gravity', '', 1.005, 1.03, null, null, 3),
      p('ph', 'pH', '', 4.5, 8),
      p('upro', 'Protein', 'mg/dL', 0, 14, null, 300, 0),
    ],
  ],
  [
    'UCS',
    'Urine Culture & Sensitivity',
    'Microbiology',
    'Urine (sterile)',
    48,
    35,
    [p('cfu', 'Colony count', '×10³ CFU/mL', 0, 10, null, 100, 0)],
  ],
  [
    'BCS',
    'Blood Culture',
    'Microbiology',
    'Blood (culture bottle)',
    72,
    55,
    [p('bgi', 'Growth index', 'index', 0, 1, null, 3, 2)],
  ],
  [
    'ABG',
    'Arterial Blood Gas',
    'Biochemistry',
    'Arterial blood',
    1,
    40,
    [
      p('aph', 'pH', '', 7.35, 7.45, 7.2, 7.6, 2),
      p('pco2', 'pCO₂', 'mmHg', 35, 45, 20, 70, 0),
      p('po2', 'pO₂', 'mmHg', 80, 100, 40, null, 0),
    ],
  ],
  [
    'DDIM',
    'D-Dimer',
    'Hematology',
    'Citrated plasma',
    2,
    38,
    [p('dd', 'D-Dimer', 'µg/mL FEU', 0, 0.5, null, 5, 2)],
  ],
];

export const labTests = CATALOG.map(
  ([code, name, category, sampleType, turnaroundHours, price, parameters], index) => ({
    id: `LT-${101 + index}`,
    code,
    name,
    category,
    sampleType,
    turnaroundHours,
    price,
    parameters,
    parametersCount: parameters.length,
    status: 'active',
    createdAt: daysFromNow(-1200),
  }),
);

/** Classify a value against its reference and critical ranges. */
export const flagValue = (parameter, value) => {
  const number = Number(value);
  if (parameter.criticalLow !== null && number <= parameter.criticalLow) return 'critical';
  if (parameter.criticalHigh !== null && number >= parameter.criticalHigh) return 'critical';
  if (number < parameter.low) return 'low';
  if (number > parameter.high) return 'high';
  return 'normal';
};

const round = (value, decimals) => Number(Number(value).toFixed(decimals));

const sampleValue = (parameter, mode) => {
  const span = parameter.high - parameter.low || Math.max(parameter.high, 1);
  if (mode === 'critical' && (parameter.criticalHigh !== null || parameter.criticalLow !== null)) {
    return parameter.criticalHigh !== null
      ? round(parameter.criticalHigh * rnd.float(1.02, 1.25), parameter.decimals)
      : round(parameter.criticalLow * rnd.float(0.7, 0.98), parameter.decimals);
  }
  if (mode === 'abnormal')
    return round(parameter.high + span * rnd.float(0.05, 0.4), parameter.decimals);
  return round(parameter.low + span * rnd.float(0.1, 0.9), parameter.decimals);
};

export const buildResults = (test, entries) =>
  test.parameters.map((parameter) => {
    const value = entries[parameter.key];
    return {
      key: parameter.key,
      name: parameter.name,
      unit: parameter.unit,
      low: parameter.low,
      high: parameter.high,
      value: Number(value),
      flag: flagValue(parameter, value),
    };
  });

const generateResults = (test, mode) => {
  const criticalIndex = mode === 'critical' ? rnd.int(0, test.parameters.length - 1) : -1;
  const abnormalIndex = mode === 'abnormal' ? rnd.int(0, test.parameters.length - 1) : -1;
  const entries = Object.fromEntries(
    test.parameters.map((parameter, index) => [
      parameter.key,
      sampleValue(
        parameter,
        index === criticalIndex ? 'critical' : index === abnormalIndex ? 'abnormal' : 'normal',
      ),
    ]),
  );
  return buildResults(test, entries);
};

const ORDER_NOTES = [
  'Fasting sample',
  'Pre-operative work-up',
  'Follow-up of abnormal result',
  'Rule out infection',
  '',
  '',
  '',
];
const TECHNICIANS = ['K. Mensah', 'L. Duarte', 'R. Iyer', 'S. Novak'];

const generateOrder = (index) => {
  const patient = rnd.pick(db.patients);
  const doctor = db.doctors.find((item) => item.id === patient.doctorId) ?? rnd.pick(db.doctors);
  const test = rnd.pick(labTests);
  // ~24 orders today so the operational tiles are always populated.
  const hoursAgo =
    index < 24
      ? rnd.float(0.2, Math.max(0.5, new Date().getHours() - 0.2))
      : rnd.float(24, 14 * 24);
  const orderedAt = new Date(Date.now() - hoursAgo * HOUR_MS);
  const priority = rnd.weighted([
    ['routine', 6],
    ['urgent', 2.5],
    ['stat', 1],
  ]);
  const age = Date.now() - orderedAt.getTime();
  const due = test.turnaroundHours * HOUR_MS;

  let status;
  if (age < 0.5 * HOUR_MS) status = LAB_STATUS.PENDING;
  else if (age < due)
    status = rnd.weighted([
      [LAB_STATUS.PENDING, 2],
      [LAB_STATUS.PROCESSING, 3],
      [LAB_STATUS.COMPLETED, 3],
    ]);
  else
    status = rnd.weighted([
      [LAB_STATUS.COMPLETED, 12],
      [LAB_STATUS.CRITICAL, 1],
      [LAB_STATUS.CANCELLED, 0.8],
    ]);
  if (index < 24 && status === LAB_STATUS.COMPLETED && rnd.bool(0.15)) status = LAB_STATUS.CRITICAL;

  const resulted = [LAB_STATUS.COMPLETED, LAB_STATUS.CRITICAL].includes(status);
  const completedAt = resulted
    ? new Date(
        Math.min(
          Date.now() - 5 * MINUTE_MS,
          orderedAt.getTime() + rnd.float(0.4, 1) * Math.min(due, age),
        ),
      )
    : null;
  const mode = status === LAB_STATUS.CRITICAL ? 'critical' : rnd.bool(0.25) ? 'abnormal' : 'normal';

  return {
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
    priority,
    status,
    orderedAt: orderedAt.toISOString(),
    sampleCollectedAt:
      status === LAB_STATUS.PENDING
        ? null
        : new Date(orderedAt.getTime() + 20 * MINUTE_MS).toISOString(),
    completedAt: completedAt?.toISOString() ?? null,
    results: resulted ? generateResults(test, mode) : null,
    isCritical: status === LAB_STATUS.CRITICAL,
    resultNotes:
      status === LAB_STATUS.CRITICAL ? 'Critical value phoned to the requesting clinician.' : null,
    reportedBy: resulted ? rnd.pick(TECHNICIANS) : null,
    cancelReason:
      status === LAB_STATUS.CANCELLED ? 'Sample haemolysed - recollection requested' : null,
    notes: rnd.pick(ORDER_NOTES),
    price: test.price,
  };
};

export const labOrders = Array.from({ length: 150 }, (_, index) => generateOrder(index))
  .sort((a, b) => new Date(a.orderedAt) - new Date(b.orderedAt))
  .map((order, index) => ({ id: `LO-${30001 + index}`, ...order, createdAt: order.orderedAt }))
  .reverse();

db.labTests = labTests;
db.labOrders = labOrders;
