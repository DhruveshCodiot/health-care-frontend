import { ROLES } from '@/constants/roles';
import { STAFF_STATUS } from '@/constants/status';
import { EMPLOYMENT_TYPE, STAFF_SHIFT } from '@/features/staff/staffConstants';
import { db } from '../db';
import { FIRST_NAMES, LAST_NAMES, createRandom, daysFromNow } from '../random';
import { DEPARTMENT_SEED } from './departments';

/**
 * Non-physician hospital staff: nurses, technicians, front desk, pharmacy, finance and
 * administration. Doctors live in `people.js`.
 */
const rnd = createRandom(4401);

const departmentById = Object.fromEntries(
  DEPARTMENT_SEED.map((department) => [department.id, department]),
);
const INPATIENT_DEPARTMENTS = DEPARTMENT_SEED.filter((department) => department.totalBeds > 0).map(
  (d) => d.id,
);

const ROLE_PROFILES = {
  [ROLES.NURSE]: {
    weight: 11,
    departments: INPATIENT_DEPARTMENTS,
    designations: [
      'Staff Nurse',
      'Staff Nurse',
      'Senior Staff Nurse',
      'Charge Nurse',
      'Nurse Practitioner',
    ],
  },
  [ROLES.LAB_TECHNICIAN]: {
    weight: 3,
    departments: ['DEP-10', 'DEP-10', 'DEP-09'],
    designations: ['Medical Lab Technician', 'Phlebotomist', 'Senior Lab Scientist'],
  },
  [ROLES.RECEPTIONIST]: {
    weight: 3,
    departments: ['DEP-01', 'DEP-02', 'DEP-05', 'DEP-06', 'DEP-08'],
    designations: ['Front Desk Executive', 'Patient Coordinator', 'Admissions Clerk'],
  },
  [ROLES.PHARMACIST]: {
    weight: 2,
    departments: ['DEP-01', 'DEP-07', 'DEP-08'],
    designations: ['Clinical Pharmacist', 'Pharmacy Assistant'],
  },
  [ROLES.ACCOUNTANT]: {
    weight: 1,
    departments: ['DEP-04', 'DEP-08'],
    designations: ['Billing Executive', 'Insurance Coordinator'],
  },
  [ROLES.ADMIN]: {
    weight: 1,
    departments: DEPARTMENT_SEED.map((d) => d.id),
    designations: ['Department Administrator', 'Operations Manager'],
  },
};

const ROLE_WEIGHTS = Object.entries(ROLE_PROFILES).map(([role, profile]) => [role, profile.weight]);

const usedEmails = new Set();
const uniqueEmail = (firstName, lastName) => {
  const base = `${firstName}.${lastName}`.toLowerCase().replace(/[^a-z.]/g, '');
  let candidate = `${base}@medicare.example.com`;
  let suffix = 2;
  while (usedEmails.has(candidate)) {
    candidate = `${base}${suffix}@medicare.example.com`;
    suffix += 1;
  }
  usedEmails.add(candidate);
  return candidate;
};

const phone = () =>
  `+1 ${rnd.int(201, 989)} ${rnd.int(200, 999)} ${String(rnd.int(0, 9999)).padStart(4, '0')}`;

export const staff = Array.from({ length: 64 }, (_, index) => {
  // Guarantee every role appears at least once, then follow the realistic mix.
  const role = index < ROLE_WEIGHTS.length ? ROLE_WEIGHTS[index][0] : rnd.weighted(ROLE_WEIGHTS);
  const profile = ROLE_PROFILES[role];
  const department = departmentById[rnd.pick(profile.departments)];
  const firstName = rnd.pick(FIRST_NAMES);
  const lastName = rnd.pick(LAST_NAMES);
  const designation =
    role === ROLES.NURSE && department.id === 'DEP-07'
      ? 'ICU Nurse'
      : rnd.pick(profile.designations);
  const joinedDaysAgo = rnd.int(30, 4200);

  return {
    id: `ST-${1001 + index}`,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    role,
    designation,
    departmentId: department.id,
    departmentName: department.name,
    email: uniqueEmail(firstName, lastName),
    phone: phone(),
    shift: rnd.weighted([
      [STAFF_SHIFT.MORNING, 5],
      [STAFF_SHIFT.EVENING, 3],
      [STAFF_SHIFT.NIGHT, 2],
    ]),
    status: rnd.weighted([
      [STAFF_STATUS.ACTIVE, 8.5],
      [STAFF_STATUS.ON_LEAVE, 1],
      [STAFF_STATUS.INACTIVE, 0.5],
    ]),
    employmentType: rnd.weighted([
      [EMPLOYMENT_TYPE.FULL_TIME, 7],
      [EMPLOYMENT_TYPE.PART_TIME, 2],
      [EMPLOYMENT_TYPE.CONTRACT, 1],
    ]),
    joinedAt: daysFromNow(-joinedDaysAgo).slice(0, 10),
    createdAt: daysFromNow(-joinedDaysAgo),
    updatedAt: daysFromNow(-rnd.int(0, Math.min(joinedDaysAgo, 60))),
  };
});

// Register on the shared mock database like the other data modules.
db.staff = staff;
