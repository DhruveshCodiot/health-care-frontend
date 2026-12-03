import { createRandom, daysFromNow } from '../random';
import { hashString } from '@/utils/helpers';

/**
 * Per-patient clinical records (medical history timeline + documents).
 * Generated lazily and deterministically from the patient id, then cached so
 * the same patient always shows the same records during a session.
 */

const RECORD_TEMPLATES = [
  {
    type: 'diagnosis',
    title: 'Diagnosis recorded',
    details: (c) => `Diagnosed with ${c}. Care plan discussed with patient.`,
  },
  {
    type: 'procedure',
    title: 'Procedure',
    details: () => 'Minor procedure performed under local anaesthesia. No complications.',
  },
  {
    type: 'lab',
    title: 'Lab results reviewed',
    details: () => 'Complete blood count and metabolic panel within normal limits.',
  },
  {
    type: 'prescription',
    title: 'Prescription issued',
    details: () => 'Medication prescribed for 14 days. Follow-up advised.',
  },
  {
    type: 'vitals',
    title: 'Vitals check',
    details: () => 'BP 124/82 mmHg, HR 76 bpm, SpO2 98%, Temp 36.8 °C.',
  },
  {
    type: 'imaging',
    title: 'Imaging study',
    details: () => 'Chest X-ray: no acute cardiopulmonary findings.',
  },
  {
    type: 'note',
    title: 'Clinical note',
    details: () => 'Patient reports improvement in symptoms. Continue current management.',
  },
  {
    type: 'vaccination',
    title: 'Vaccination',
    details: () => 'Influenza vaccine administered. No adverse reaction observed.',
  },
];

const MEDICATIONS = [
  { name: 'Amlodipine', dosage: '5 mg', frequency: 'Once daily' },
  { name: 'Metformin', dosage: '500 mg', frequency: 'Twice daily' },
  { name: 'Atorvastatin', dosage: '20 mg', frequency: 'Once daily at night' },
  { name: 'Salbutamol inhaler', dosage: '100 mcg', frequency: 'As needed' },
  { name: 'Levothyroxine', dosage: '50 mcg', frequency: 'Once daily' },
  { name: 'Paracetamol', dosage: '500 mg', frequency: 'Every 6 hours as needed' },
  { name: 'Omeprazole', dosage: '20 mg', frequency: 'Once daily before breakfast' },
];

const DOCUMENTS = [
  { category: 'Lab Report', name: 'Complete Blood Count', fileType: 'pdf' },
  { category: 'Lab Report', name: 'Lipid Profile', fileType: 'pdf' },
  { category: 'Imaging', name: 'Chest X-Ray', fileType: 'jpg' },
  { category: 'Imaging', name: 'MRI Brain Report', fileType: 'pdf' },
  { category: 'Prescription', name: 'Prescription', fileType: 'pdf' },
  { category: 'Discharge Summary', name: 'Discharge Summary', fileType: 'pdf' },
  { category: 'Consent Form', name: 'Treatment Consent', fileType: 'pdf' },
  { category: 'Insurance', name: 'Insurance Card', fileType: 'png' },
];

const cache = new Map();

const buildRecords = (patient, doctors) => {
  const rnd = createRandom(Math.abs(hashString(patient.id)) + 17);
  const careTeam = [
    doctors.find((d) => d.id === patient.doctorId),
    ...rnd.sample(doctors, 2),
  ].filter(Boolean);
  const conditions = patient.conditions?.length ? patient.conditions : ['Seasonal allergies'];

  const history = Array.from({ length: rnd.int(3, 8) }, (_, index) => {
    const template = rnd.pick(RECORD_TEMPLATES);
    const doctor = rnd.pick(careTeam);
    return {
      id: `${patient.id}-MH-${index + 1}`,
      type: template.type,
      title: template.title,
      details: template.details(rnd.pick(conditions)),
      date: daysFromNow(-rnd.int(index * 20, index * 20 + 19)),
      doctorName: doctor?.name ?? '—',
      departmentName: doctor?.departmentName ?? patient.departmentName,
    };
  }).sort((a, b) => b.date.localeCompare(a.date));

  const medications = rnd.sample(MEDICATIONS, rnd.int(0, 3)).map((medication, index) => ({
    id: `${patient.id}-RX-${index + 1}`,
    ...medication,
    startedAt: daysFromNow(-rnd.int(10, 300)),
    prescribedBy: rnd.pick(careTeam)?.name ?? '—',
  }));

  const vitals = {
    bloodPressure: `${rnd.int(108, 142)}/${rnd.int(68, 92)}`,
    heartRate: rnd.int(60, 98),
    temperature: rnd.float(36.4, 37.6, 1),
    oxygenSaturation: rnd.int(94, 100),
    weight: rnd.int(18, 98),
    height: rnd.int(95, 190),
    recordedAt: daysFromNow(-rnd.int(0, 30)),
  };

  const documents = rnd.sample(DOCUMENTS, rnd.int(0, 5)).map((document, index) => ({
    id: `${patient.id}-DOC-${index + 1}`,
    name: `${document.name}.${document.fileType}`,
    category: document.category,
    fileType: document.fileType,
    size: rnd.int(80, 4200) * 1024,
    uploadedBy: rnd.pick(careTeam)?.name ?? 'Front Desk',
    uploadedAt: daysFromNow(-rnd.int(1, 400)),
  }));
  documents.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

  return { history, medications, vitals, documents };
};

/** Cached clinical records for a patient. */
export const getPatientRecords = (patient, doctors) => {
  if (!cache.has(patient.id)) cache.set(patient.id, buildRecords(patient, doctors));
  return cache.get(patient.id);
};

/** Forget records for a deleted patient. */
export const clearPatientRecords = (patientId) => cache.delete(patientId);
