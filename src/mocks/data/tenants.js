import { db } from '../db';
import { FIRST_NAMES, LAST_NAMES, createRandom, daysFromNow } from '../random';
import { FEATURE_PERMISSIONS, ROLE_TEMPLATES, withAdministration } from './organizationAccess';

/**
 * Platform tenants = organizations, stored in the API's shapes:
 * - db.tenants: OrganizationView (+ internal fields)
 * - db.tenantClinics: PlatformClinicView + `organizationId`
 * - db.tenantMembers: MemberResponse + `organizationId`, `createdAt`
 * - db.tenantRoles: RoleView + `organizationId` (the default roles, seeded per organization)
 * Workspaces include the ones the sign-in mocks use, so they show as taken.
 */

const rnd = createRandom(2026);

/** Extra clinic sites, by suffix. */
const BRANCHES = ['North', 'East', 'Westside', 'Riverside', 'Midtown', 'Lakeview'];
const STREETS = ['Main', 'Oak', 'Elm', 'Harbor', 'Pine'];

const pad = (n) => String(n).padStart(3, '0');

/** Clinics each seeded tenant may have (by workspace); default 1. */
const CLINIC_LIMITS = {
  riverbend: 3,
  northgate: 3,
  'riverbend-demo': 1,
  'harbor-spine': 5,
  'maple-leaf-physio': 2,
  kensington: 1,
  'sunrise-wellness': 3,
  'coastal-kids': 3,
  'peak-pt': 1,
};

/** Organizations without some feature permissions (all others have every one). */
const DISABLED_FEATURES = {
  'riverbend-demo': ['exports.run', 'benefits.manage'],
  'peak-pt': ['patients.clinical.read', 'patients.clinical.write', 'exports.run'],
  kensington: ['exports.run'],
};

/**
 * [name, code, status (active | invited | suspended), owner name, owner email,
 *  [first clinic, city, state, ZIP, time zone], clinics, members, created (days ago)]
 */
const SEED = [
  [
    'Riverbend Physical Therapy',
    'riverbend',
    'active',
    'Olivia Owner',
    'owner@riverbend.test',
    ['Riverbend PT – Downtown', 'Portland', 'OR', '97204', 'America/Los_Angeles'],
    3,
    42,
    -240,
  ],
  [
    'Northgate Rehab',
    'northgate',
    'active',
    'Marcus Hale',
    'marcus.hale@northgate.test',
    ['Northgate Rehab Center', 'Seattle', 'WA', '98101', 'America/Los_Angeles'],
    2,
    27,
    -180,
  ],
  [
    'Riverbend Demo',
    'riverbend-demo',
    'active',
    'Priya Natarajan',
    'priya@riverbend-demo.test',
    ['Riverbend Demo Clinic', 'Austin', 'TX', '78701', 'America/Chicago'],
    1,
    9,
    -120,
  ],
  [
    'Harbor Spine & Sports',
    'harbor-spine',
    'active',
    'Daniel Okafor',
    'daniel@harborspine.test',
    ['Harbor Spine – Waterfront', 'Boston', 'MA', '02110', 'America/New_York'],
    4,
    58,
    -96,
  ],
  [
    'Maple Leaf Physio',
    'maple-leaf-physio',
    'active',
    'Chloé Tremblay',
    'chloe@mapleleaf.test',
    ['Maple Leaf Physio – Lakeside', 'Burlington', 'VT', '05401', 'America/New_York'],
    2,
    19,
    -75,
  ],
  [
    'Kensington Movement Clinic',
    'kensington',
    'invited',
    'Amelia Brooks',
    'amelia@kensington.test',
    ['Kensington Avenue', 'Philadelphia', 'PA', '19125', 'America/New_York'],
    1,
    1,
    -6,
  ],
  [
    'Sunrise Wellness Group',
    'sunrise-wellness',
    'suspended',
    'Rahul Mehta',
    'rahul@sunrise.test',
    ['Sunrise Wellness – Midtown', 'Phoenix', 'AZ', '85004', 'America/Phoenix'],
    3,
    31,
    -210,
  ],
  [
    'Coastal Kids Therapy',
    'coastal-kids',
    'active',
    'Grace Kim',
    'grace@coastalkids.test',
    ['Coastal Kids – Bayside', 'San Diego', 'CA', '92101', 'America/Los_Angeles'],
    2,
    16,
    -40,
  ],
  [
    'Peak Performance PT',
    'peak-pt',
    'invited',
    'Jordan Ellis',
    'jordan@peakpt.test',
    ['Peak PT – Boulder', 'Boulder', 'CO', '80302', 'America/Denver'],
    1,
    1,
    -2,
  ],
];

const slug = (value) =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const DEFAULT_HOURS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((day) => ({
  day,
  open: '08:00',
  close: '18:00',
}));

/** Clinics for an organization: the named first clinic plus branch sites. */
const buildClinics = (organizationId, index, [name, city, state, zip, timezone], count) =>
  Array.from({ length: count }, (_, n) => {
    const clinicName =
      n === 0 ? name : `${name.split(/ [–-] /)[0]} – ${BRANCHES[(index + n) % BRANCHES.length]}`;
    return {
      id: `CL-${2000 + index * 10 + n + 1}`,
      organizationId,
      code: slug(clinicName),
      name: clinicName,
      timezone,
      status: 'active',
      profile: {
        address: {
          line1: `${100 + index * 7 + n * 31} ${STREETS[n % STREETS.length]} Street`,
          city,
          state,
          postalCode: zip,
        },
        phone: `+1503555${String(1000 + index * 10 + n).slice(-4)}`,
      },
      hours: DEFAULT_HOURS,
      memberCount: 0,
      primary: n === 0,
    };
  });

/** The default roles, seeded for an organization. */
export const seedRoles = (organizationId, createdAt) =>
  ROLE_TEMPLATES.map((template, index) => ({
    id: `RL-${organizationId.slice(3)}-${index + 1}`,
    organizationId,
    code: template.code,
    name: template.name,
    description: template.description,
    permissions: [...template.permissions],
    isDefault: true,
    locked: template.locked,
    createdAt,
  }));

const MEMBER_ROLE_WEIGHTS = [
  ['doctor', 6],
  ['clinic_manager', 2],
];

const credentialFor = (kind) => ({
  kind,
  licenseStatus: kind === 'none' ? 'not_required' : 'valid',
  verified: kind !== 'none',
  warnings: [],
});

/** Members: the owner first, then a deterministic team. */
const buildMembers = (org, roles, clinics, count) => {
  const domain = org.owner.email.split('@')[1];
  const roleRef = (code) => {
    const role = roles.find((item) => item.code === code);
    return { id: role.id, code: role.code, name: role.name };
  };
  const members = [
    {
      membershipId: `MB-${org.id.slice(3)}-001`,
      userId: org.owner.userId,
      organizationId: org.id,
      email: org.owner.email,
      fullName: org.owner.fullName,
      status: 'active',
      isOrgAdmin: true,
      roles: [roleRef('owner')],
      extraPermissions: [],
      branchAccess: { mode: 'all', clinicIds: [] },
      credentialType: 'none',
      credential: credentialFor('none'),
      workHours: [],
      mustChangePassword: !org.ownerActivated,
      mfaEnrolled: org.ownerActivated,
      ...(org.owner.lastSignInAt ? { lastActiveAt: org.owner.lastSignInAt } : {}),
      createdAt: org.createdAt,
    },
  ];
  for (let n = 1; n < count; n += 1) {
    const first = rnd.pick(FIRST_NAMES);
    const last = rnd.pick(LAST_NAMES);
    const clinic = rnd.pick(clinics);
    const code = rnd.weighted(MEMBER_ROLE_WEIGHTS);
    const status = rnd.weighted([
      ['active', 9],
      ['suspended', 1],
    ]);
    const signedIn = status === 'active' && rnd.int(0, 9) > 0;
    const kind = code === 'doctor' ? rnd.pick(['PT', 'PTA', 'MA']) : 'none';
    members.push({
      membershipId: `MB-${org.id.slice(3)}-${pad(n + 1)}`,
      userId: `U-${org.id.slice(3)}-${pad(n + 1)}`,
      organizationId: org.id,
      email: `${first}.${last}${n}@${domain}`.toLowerCase().replace(/[^a-z0-9.@-]/g, ''),
      fullName: `${first} ${last}`,
      status,
      isOrgAdmin: false,
      roles: [roleRef(code)],
      extraPermissions: n % 7 === 0 ? ['exports.run'] : [],
      branchAccess:
        clinics.length > 1
          ? { mode: 'selected', clinicIds: [clinic.id] }
          : { mode: 'all', clinicIds: [] },
      credentialType: kind,
      credential: credentialFor(kind),
      workHours: [],
      mustChangePassword: !signedIn,
      mfaEnrolled: signedIn,
      ...(signedIn ? { lastActiveAt: daysFromNow(-rnd.int(0, 20), rnd.int(8, 18)) } : {}),
      createdAt: daysFromNow(-rnd.int(1, 200)),
    });
  }
  return members;
};

export const tenantClinics = [];
export const tenantMembers = [];
export const tenantRoles = [];

export const tenants = SEED.map(
  ([name, code, status, ownerName, ownerEmail, clinic, clinicCount, memberCount, day], index) => {
    const id = `TN-${1001 + index}`;
    const createdAt = daysFromNow(day, 10, 15);
    const ownerActivated = status !== 'invited';
    const lastActiveAt = ownerActivated ? daysFromNow(-(index % 4), 9, 30) : null;
    const clinics = buildClinics(id, index, clinic, clinicCount);
    const org = {
      id,
      code,
      name,
      status: status === 'suspended' ? 'suspended' : 'active',
      ownerActivated,
      owner: {
        userId: `U-${id.slice(3)}-001`,
        fullName: ownerName,
        email: ownerEmail,
        lastSignInAt: lastActiveAt,
      },
      primaryClinic: {
        id: clinics[0].id,
        name: clinics[0].name,
        city: clinics[0].profile.address.city,
      },
      activeClinics: clinicCount,
      clinicLimit: Math.max(CLINIC_LIMITS[code] ?? 1, clinicCount),
      memberCount,
      activeMemberCount: 0,
      enabledPermissions: withAdministration(
        FEATURE_PERMISSIONS.filter((key) => !(DISABLED_FEATURES[code] ?? []).includes(key)),
      ),
      createdAt,
      updatedAt: createdAt,
      lastActiveAt,
    };
    const roles = seedRoles(id, createdAt);
    const members = buildMembers(org, roles, clinics, memberCount);
    org.activeMemberCount = members.filter((member) => member.status === 'active').length;
    clinics.forEach((site) => {
      site.memberCount = members.filter(
        (member) =>
          member.branchAccess.mode === 'all' || member.branchAccess.clinicIds.includes(site.id),
      ).length;
    });
    tenantClinics.push(...clinics);
    tenantMembers.push(...members);
    tenantRoles.push(...roles);
    return org;
  },
);

db.tenants = tenants;
db.tenantClinics = tenantClinics;
db.tenantMembers = tenantMembers;
db.tenantRoles = tenantRoles;
