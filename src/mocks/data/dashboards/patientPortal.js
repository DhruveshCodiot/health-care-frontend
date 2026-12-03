import { APPOINTMENT_STATUS, LAB_STATUS } from '@/constants/status';
import { ROLES } from '@/constants/roles';
import { db } from '../../db';
import { createRandom } from '../../random';
import { payments } from '../billing';
import '../laboratory';
import '../pharmacy';
import { getPatientRecords } from '../patientRecords';
import { staff } from '../staff';
import { seedFor, startOfDay } from './doctor';

/**
 * Patient portal preview: what a patient sees when they sign in to the portal, assembled from
 * their appointments, prescriptions, lab orders, invoices and clinical record.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const OPTION_COUNT = 20;
const OPEN_APPOINTMENT_STATUSES = [APPOINTMENT_STATUS.SCHEDULED, APPOINTMENT_STATUS.CONFIRMED];
const RESULTED_LAB_STATUSES = [LAB_STATUS.COMPLETED, LAB_STATUS.CRITICAL];
const OPEN_INVOICE_STATUSES = ['pending', 'partial', 'overdue'];
const VITALS_MONTHS = 6;

const upcomingFor = (patientId, now) =>
  db.appointments
    .filter(
      (item) =>
        item.patientId === patientId &&
        OPEN_APPOINTMENT_STATUSES.includes(item.status) &&
        new Date(item.date).getTime() > now,
    )
    .sort((a, b) => new Date(a.date) - new Date(b.date));

const resultedLabsFor = (patientId) =>
  db.labOrders
    .filter(
      (order) => order.patientId === patientId && RESULTED_LAB_STATUSES.includes(order.status),
    )
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

/**
 * Patients worth previewing: those with an upcoming visit, richest records first, so the default
 * selection shows a fully populated portal.
 */
const previewCandidates = (now) =>
  db.patients
    .map((patient) => {
      const upcoming = upcomingFor(patient.id, now).length;
      if (!upcoming) return { patient, upcoming, score: 0 };
      const labs = resultedLabsFor(patient.id).length;
      const balance = db.invoices.some(
        (invoice) => invoice.patientId === patient.id && invoice.balance > 0,
      );
      const medications =
        getPatientRecords(patient, db.doctors).medications.length +
        db.prescriptions.filter((rx) => rx.patientId === patient.id).length;
      return {
        patient,
        upcoming,
        score: (labs ? 4 : 0) + (medications ? 3 : 0) + (balance ? 2 : 0) + upcoming,
      };
    })
    .filter((entry) => entry.upcoming > 0)
    .sort((a, b) => b.score - a.score || a.patient.id.localeCompare(b.patient.id))
    .slice(0, OPTION_COUNT)
    .map((entry) => entry.patient);

const toOption = (patient) => ({ value: patient.id, label: `${patient.name} (${patient.id})` });

const buildMedications = (patient, records) => {
  const rnd = createRandom(seedFor(patient.id, 'refills'));
  const fromRecords = records.medications.map((medication) => ({
    id: medication.id,
    name: medication.name,
    dosage: medication.dosage,
    frequency: medication.frequency,
    prescribedBy: medication.prescribedBy,
    startedAt: medication.startedAt,
    refillsLeft: rnd.int(0, 4),
  }));
  const fromPrescriptions = db.prescriptions
    .filter((rx) => rx.patientId === patient.id && rx.status !== 'cancelled')
    .slice(0, 2)
    .flatMap((rx) =>
      rx.items.map((item, index) => ({
        id: `${rx.id}-${index + 1}`,
        name: item.medicineName,
        dosage: item.dosage,
        frequency: item.frequency,
        prescribedBy: rx.doctorName,
        startedAt: rx.prescribedAt,
        refillsLeft: rnd.int(0, 3),
      })),
    );
  return [...fromPrescriptions, ...fromRecords].slice(0, 6);
};

const buildTestResults = (patientId) =>
  resultedLabsFor(patientId)
    .slice(0, 3)
    .flatMap((order) =>
      (order.results ?? []).map((result) => ({
        id: `${order.id}-${result.key}`,
        orderId: order.id,
        testName: order.testName,
        name: result.name,
        value: result.value,
        unit: result.unit,
        low: result.low,
        high: result.high,
        flag: result.flag,
        date: order.completedAt,
      })),
    )
    .slice(0, 8);

/** Monthly readings for the last six months, ending at the latest recorded vitals. */
const buildVitalsTrend = (patient, records) => {
  const rnd = createRandom(seedFor(patient.id, 'vitals'));
  const [latestSystolic, latestDiastolic] = records.vitals.bloodPressure.split('/').map(Number);
  const latestWeight = records.vitals.weight;
  const today = startOfDay();

  return Array.from({ length: VITALS_MONTHS }, (_, index) => {
    const monthsAgo = VITALS_MONTHS - 1 - index;
    const date = new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1);
    const isLatest = monthsAgo === 0;
    // Readings drift towards the latest value: older months sit a little higher.
    return {
      month: date.toISOString(),
      systolic: isLatest ? latestSystolic : latestSystolic + rnd.int(-4, 3 + monthsAgo * 2),
      diastolic: isLatest ? latestDiastolic : latestDiastolic + rnd.int(-3, 2 + monthsAgo),
      weight: isLatest
        ? latestWeight
        : Math.max(10, Math.round((latestWeight + rnd.float(-1, monthsAgo * 0.6, 1)) * 10) / 10),
    };
  });
};

const buildBilling = (patient) => {
  const invoices = db.invoices.filter((invoice) => invoice.patientId === patient.id);
  const open = invoices.filter((invoice) => OPEN_INVOICE_STATUSES.includes(invoice.status));
  const lastPayment = payments
    .filter((payment) => payment.patientId === patient.id && payment.status === 'success')
    .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt))[0];
  const nextDue = [...open].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];

  return {
    balanceDue: open.reduce((sum, invoice) => sum + invoice.balance, 0),
    openInvoices: open.length,
    overdueInvoices: open.filter((invoice) => invoice.status === 'overdue').length,
    nextDueDate: nextDue?.dueDate ?? null,
    totalBilled: invoices.reduce((sum, invoice) => sum + invoice.total, 0),
    insuranceProvider: patient.insuranceProvider,
    lastPayment: lastPayment
      ? { amount: lastPayment.amount, paidAt: lastPayment.paidAt, method: lastPayment.method }
      : null,
  };
};

const buildCareTeam = (patient, records) => {
  const rnd = createRandom(seedFor(patient.id, 'care-team'));
  const primary = db.doctors.find((doctor) => doctor.id === patient.doctorId);
  const consultants = [...new Set(records.history.map((entry) => entry.doctorName))]
    .map((name) => db.doctors.find((doctor) => doctor.name === name))
    .filter((doctor) => doctor && doctor.id !== primary?.id)
    .slice(0, 2);
  const nurses = staff.filter((member) => member.role === ROLES.NURSE);
  const nurse =
    rnd.pick(nurses.filter((member) => member.departmentId === patient.departmentId)) ??
    rnd.pick(nurses);

  return [
    primary && {
      id: primary.id,
      name: primary.name,
      role: 'Primary physician',
      detail: primary.specialization,
      departmentName: primary.departmentName,
    },
    ...consultants.map((doctor) => ({
      id: doctor.id,
      name: doctor.name,
      role: 'Consultant',
      detail: doctor.specialization,
      departmentName: doctor.departmentName,
    })),
    nurse && {
      id: nurse.id,
      name: nurse.name,
      role: 'Care nurse',
      detail: nurse.designation,
      departmentName: nurse.departmentName,
    },
  ].filter(Boolean);
};

const buildMessages = (patient, { careTeam, upcoming, testResults, billing }, now) => {
  const rnd = createRandom(seedFor(patient.id, 'messages'));
  const author = (index) => careTeam[index % Math.max(careTeam.length, 1)];
  const pastTime = (maxDays) => new Date(now - rnd.float(0.05, maxDays, 2) * DAY_MS).toISOString();
  const messages = [];

  if (upcoming[0]) {
    messages.push({
      id: `${patient.id}-MSG-APPT`,
      from: upcoming[0].doctorName,
      role: 'Appointment reminder',
      subject: `Your ${upcoming[0].type.toLowerCase()} is coming up`,
      preview: 'Please arrive 15 minutes early and bring your current medication list.',
      at: pastTime(1),
      unread: true,
    });
  }
  if (testResults[0]) {
    const sender = author(0);
    messages.push({
      id: `${patient.id}-MSG-LAB`,
      from: sender?.name ?? 'Care team',
      role: sender?.role ?? 'Care team',
      subject: `${testResults[0].testName} results are ready`,
      preview:
        testResults[0].flag === 'normal'
          ? 'Your results are within the expected range. No action needed.'
          : 'Some values are outside the reference range. We will discuss them at your next visit.',
      at: pastTime(3),
      unread: testResults[0].flag !== 'normal',
    });
  }
  if (billing.balanceDue > 0) {
    messages.push({
      id: `${patient.id}-MSG-BILL`,
      from: 'Billing office',
      role: 'Patient accounts',
      subject: 'A new statement is available',
      preview: 'You can review your statement and payment options in the Billing section.',
      at: pastTime(6),
      unread: false,
    });
  }
  const nurse = careTeam.find((member) => member.role === 'Care nurse');
  messages.push({
    id: `${patient.id}-MSG-WELL`,
    from: nurse?.name ?? 'Care team',
    role: nurse?.role ?? 'Care team',
    subject: 'Checking in after your last visit',
    preview: 'How are you feeling? Reply here if you have any new symptoms or questions.',
    at: pastTime(10),
    unread: false,
  });

  return messages.sort((a, b) => new Date(b.at) - new Date(a.at));
};

/**
 * `GET /dashboards/patient-portal?patientId=` - staff preview of a patient's portal home.
 * Defaults to the patient with the most complete record among those with upcoming visits.
 */
export const buildPatientPortalDashboard = (searchParams) => {
  const now = Date.now();
  const candidates = previewCandidates(now);
  const patientId = searchParams.get('patientId') || candidates[0]?.id || db.patients[0]?.id;
  const patient = db.patients.find((item) => item.id === patientId);
  if (!patient) throw { status: 404, message: 'Patient not found' };

  const records = getPatientRecords(patient, db.doctors);
  const upcoming = upcomingFor(patient.id, now).slice(0, 4);
  const testResults = buildTestResults(patient.id);
  const billing = buildBilling(patient);
  const careTeam = buildCareTeam(patient, records);
  const options = candidates.some((item) => item.id === patient.id)
    ? candidates
    : [patient, ...candidates.slice(0, OPTION_COUNT - 1)];

  return {
    patient: {
      id: patient.id,
      name: patient.name,
      firstName: patient.firstName,
      lastName: patient.lastName,
      age: patient.age,
      gender: patient.gender,
      dateOfBirth: patient.dateOfBirth,
      bloodGroup: patient.bloodGroup,
      allergies: patient.allergies ?? [],
      conditions: patient.conditions ?? [],
      phone: patient.phone,
      email: patient.email,
      insuranceProvider: patient.insuranceProvider,
      primaryDoctorName: patient.doctorName,
      departmentName: patient.departmentName,
      memberSince: patient.createdAt,
    },
    patientOptions: [...options].sort((a, b) => a.name.localeCompare(b.name)).map(toOption),
    upcomingAppointments: upcoming.map((item) => ({
      id: item.id,
      date: item.date,
      duration: item.duration,
      doctorName: item.doctorName,
      departmentName: item.departmentName,
      type: item.type,
      reason: item.reason,
      status: item.status,
      room: item.room,
    })),
    medications: buildMedications(patient, records),
    testResults,
    latestVitals: records.vitals,
    vitalsTrend: buildVitalsTrend(patient, records),
    billing,
    careTeam,
    messages: buildMessages(patient, { careTeam, upcoming, testResults, billing }, now),
    generatedAt: new Date(now).toISOString(),
  };
};
