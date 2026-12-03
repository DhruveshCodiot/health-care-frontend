import { http } from 'msw';
import { MAX_CLINIC_LIMIT } from '@/features/tenants/tenantConstants';
import { workspaceFormatError } from '@/features/tenants/tenantHelpers';
import { db } from '../db';
import {
  apiError,
  apiUrl,
  badRequest,
  isAuthorized,
  latency,
  nextId,
  ok,
  queryCollection,
  unauthorized,
} from '../utils';
import {
  FEATURE_PERMISSIONS,
  ORG_PERMISSION_CATALOGUE,
  ROLE_TEMPLATES,
  withAdministration,
} from '../data/organizationAccess';
// Registers db.tenants / tenantClinics / tenantMembers / tenantRoles.
import { seedRoles } from '../data/tenants';
import {
  addressDetails,
  locationError,
  phoneError,
  phonesView,
  storePhones,
} from './locationHandlers';

/**
 * Platform tenants, in the real API's paths and shapes (`/platform/organizations`,
 * `{ data, message, meta }`, errors `{ error: { code, message, details } }`). Used by tests
 * and the offline mock-auth mode; otherwise the app calls the API.
 */
const BASE = '/platform/organizations';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^[a-z0-9-]{2,40}$/;
const blank = (value) => value === undefined || value === null || String(value).trim() === '';
const now = () => new Date().toISOString();

const denied = async (request) => {
  await latency();
  return isAuthorized(request) ? null : unauthorized();
};

const findOrg = (id) => db.tenants.find((org) => org.id === id);
const orgNotFound = () => apiError(404, 'not_found', 'Not found in your organization');

/** Why the code can't be used (format, reserved or taken), or null. */
const codeProblem = (code = '') =>
  workspaceFormatError(code) ??
  (db.tenants.some((org) => org.code === code) ? 'This workspace name is already taken' : null);

/** Clinic body checks (`prefix` = 'clinic.' inside the create request). */
const clinicDetails = (clinic = {}, prefix = '') => {
  const details = [];
  const add = (field, message) => details.push(`${prefix}${field} ${message}`);
  if (!CODE.test(clinic.code ?? '')) add('code', 'must match /^[a-z0-9-]{2,40}$/');
  if (blank(clinic.name)) add('name', 'should not be empty');
  if (blank(clinic.timezone)) add('timezone', 'must be an IANA time zone');
  details.push(...addressDetails(clinic.profile?.address, prefix));
  return details;
};

const toClinicRecord = (organizationId, clinic, primary) => ({
  id: nextId(db.tenantClinics, 'CL-', 2000),
  organizationId,
  code: clinic.code,
  name: clinic.name.trim(),
  timezone: clinic.timezone,
  status: 'active',
  profile: storePhones(clinic.profile ?? {}),
  hours: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((day) => ({
    day,
    open: '08:00',
    close: '18:00',
  })),
  memberCount: 0,
  primary,
});

const clinicView = ({ organizationId: _organizationId, ...clinic }) => ({
  ...clinic,
  profile: phonesView(clinic.profile ?? {}),
});
const memberView = ({ organizationId: _organizationId, createdAt: _createdAt, ...member }) =>
  member;

const validPermissions = (permissions) =>
  Array.isArray(permissions) && permissions.every((key) => FEATURE_PERMISSIONS.includes(key));

export const tenantHandlers = [
  // Specific routes first: MSW uses the first match.
  http.get(apiUrl('/platform/permissions'), async ({ request }) => {
    const error = await denied(request);
    return error ?? ok(ORG_PERMISSION_CATALOGUE, { message: 'Organization permissions' });
  }),

  http.get(apiUrl('/platform/role-templates'), async ({ request }) => {
    const error = await denied(request);
    return error ?? ok(ROLE_TEMPLATES, { message: 'Default organization roles' });
  }),

  http.get(apiUrl(`${BASE}/stats`), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const live = db.tenants.filter((org) => org.status === 'active');
    return ok({
      total: db.tenants.length,
      active: live.filter((org) => org.ownerActivated).length,
      invited: live.filter((org) => !org.ownerActivated).length,
      suspended: db.tenants.filter((org) => org.status === 'suspended').length,
      clinics: db.tenants.reduce((total, org) => total + org.activeClinics, 0),
    });
  }),

  http.get(apiUrl(`${BASE}/code-availability`), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const code = (new URL(request.url).searchParams.get('code') ?? '').trim();
    const reason = codeProblem(code);
    return ok({ code, available: !reason, ...(reason ? { reason } : {}) });
  }),

  http.get(apiUrl(BASE), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const params = new URL(request.url).searchParams;
    const invited = params.get('invited');
    params.delete('invited');
    const rows = db.tenants
      .filter(
        (org) =>
          invited === null || String(org.status === 'active' && !org.ownerActivated) === invited,
      )
      .map((org) => ({
        ...org,
        ownerName: org.owner.fullName,
        ownerEmail: org.owner.email,
        clinicName: org.primaryClinic.name,
        clinicCity: org.primaryClinic.city,
      }));
    const { data, meta } = queryCollection(rows, params, {
      searchFields: ['name', 'code', 'ownerName', 'ownerEmail', 'clinicName', 'clinicCity'],
      filterFields: ['status'],
      defaultSort: { field: 'createdAt', order: 'desc' },
    });
    return ok(
      data.map(({ ownerName: _a, ownerEmail: _b, clinicName: _c, clinicCity: _d, ...org }) => org),
      { meta, message: 'Organizations' },
    );
  }),

  /** Organization + owner (temporary password) + first clinic + default roles. */
  http.post(apiUrl(BASE), async ({ request }) => {
    const error = await denied(request);
    if (error) return error;
    const { organization = {}, permissions, clinic = {}, admin = {} } = await request.json();
    const details = [];
    if (!CODE.test(organization.code ?? ''))
      details.push('organization.code must match /^[a-z0-9-]{2,40}$/');
    if (blank(organization.name)) details.push('organization.name should not be empty');
    const limit = organization.clinicLimit ?? 1;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_CLINIC_LIMIT)
      details.push(`organization.clinicLimit must be between 1 and ${MAX_CLINIC_LIMIT}`);
    if (permissions !== undefined && !validPermissions(permissions))
      details.push('permissions must be organization feature permissions');
    details.push(...clinicDetails(clinic, 'clinic.'));
    if (!EMAIL.test(admin.email ?? '')) details.push('admin.email must be an email');
    if (blank(admin.fullName)) details.push('admin.fullName should not be empty');
    if (String(admin.temporaryPassword ?? '').length < 12)
      details.push('admin.temporaryPassword must be at least 12 characters');
    if (details.length) return badRequest(details);
    const badLocation =
      locationError(clinic.profile?.address) ?? phoneError(clinic.profile ?? {}, 'profile.');
    if (badLocation) return badLocation;

    const code = organization.code;
    if (codeProblem(code))
      return apiError(409, 'organization_exists', 'An organization with this code already exists');
    const email = admin.email.trim().toLowerCase();
    if (
      db.tenants.some((org) => org.owner.email === email) ||
      db.tenantMembers.some((m) => m.email === email)
    )
      return apiError(409, 'email_in_use', 'This email already has an account');

    const time = now();
    const id = nextId(db.tenants, 'TN-', 1000);
    const clinicRecord = toClinicRecord(id, clinic, true);
    clinicRecord.memberCount = 1;
    const roles = seedRoles(id, time);
    const owner = roles.find((role) => role.code === 'owner');
    const org = {
      id,
      code,
      name: organization.name.trim(),
      status: 'active',
      ownerActivated: false,
      owner: {
        userId: `U-${id.slice(3)}-001`,
        fullName: admin.fullName.trim(),
        email,
        lastSignInAt: null,
      },
      primaryClinic: {
        id: clinicRecord.id,
        name: clinicRecord.name,
        city: clinicRecord.profile.address?.city ?? '',
      },
      activeClinics: 1,
      clinicLimit: limit,
      memberCount: 1,
      activeMemberCount: 1,
      enabledPermissions: withAdministration(permissions ?? FEATURE_PERMISSIONS),
      createdAt: time,
      updatedAt: time,
      lastActiveAt: null,
    };
    db.tenants.unshift(org);
    db.tenantClinics.push(clinicRecord);
    db.tenantRoles.push(...roles);
    const membershipId = `MB-${id.slice(3)}-001`;
    db.tenantMembers.unshift({
      membershipId,
      userId: org.owner.userId,
      organizationId: id,
      email,
      fullName: org.owner.fullName,
      status: 'active',
      isOrgAdmin: true,
      roles: [{ id: owner.id, code: owner.code, name: owner.name }],
      extraPermissions: [],
      branchAccess: { mode: 'all', clinicIds: [] },
      credentialType: 'none',
      credential: { kind: 'none', licenseStatus: 'not_required', verified: false, warnings: [] },
      workHours: [],
      mustChangePassword: true,
      mfaEnrolled: false,
      createdAt: time,
    });
    return ok(
      {
        organizationId: id,
        clinicId: clinicRecord.id,
        adminUserId: org.owner.userId,
        adminMembershipId: membershipId,
        enabledPermissions: org.enabledPermissions,
        roles: roles.map(({ id: roleId, code: roleCode, name }) => ({
          id: roleId,
          code: roleCode,
          name,
        })),
        organization: org,
      },
      { status: 201, message: 'Organization created' },
    );
  }),

  http.get(apiUrl(`${BASE}/:id/members`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    if (!findOrg(params.id)) return orgNotFound();
    const search = new URL(request.url).searchParams;
    const clinicId = search.get('clinicId');
    search.delete('clinicId');
    const rows = db.tenantMembers
      .filter((member) => member.organizationId === params.id)
      .filter(
        (member) =>
          !clinicId ||
          member.branchAccess.mode === 'all' ||
          member.branchAccess.clinicIds.includes(clinicId),
      )
      .map((member) => ({ ...member, roleId: member.roles[0]?.id ?? '' }));
    const { data, meta } = queryCollection(rows, search, {
      searchFields: ['fullName', 'email'],
      filterFields: ['status', 'roleId'],
      defaultSort: { field: 'createdAt', order: 'asc' },
    });
    return ok(
      data.map(({ roleId: _roleId, ...member }) => memberView(member)),
      { meta, message: 'Members' },
    );
  }),

  http.get(apiUrl(`${BASE}/:id/clinics`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    if (!findOrg(params.id)) return orgNotFound();
    return ok(
      db.tenantClinics.filter((clinic) => clinic.organizationId === params.id).map(clinicView),
      { message: 'Clinics' },
    );
  }),

  /** Refused at the clinic limit (409 clinic_limit_reached). */
  http.post(apiUrl(`${BASE}/:id/clinics`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    if (!org) return orgNotFound();
    const clinic = await request.json();
    const details = clinicDetails(clinic);
    if (details.length) return badRequest(details);
    const badLocation =
      locationError(clinic.profile?.address) ?? phoneError(clinic.profile ?? {}, 'profile.');
    if (badLocation) return badLocation;
    if (org.activeClinics >= org.clinicLimit) {
      return apiError(
        409,
        'clinic_limit_reached',
        `Clinic limit reached (${org.activeClinics} of ${org.clinicLimit}). Raise the limit to add another clinic.`,
      );
    }
    if (
      db.tenantClinics.some((item) => item.organizationId === org.id && item.code === clinic.code)
    )
      return apiError(409, 'clinic_exists', 'A clinic with this code already exists');
    const record = toClinicRecord(org.id, clinic, false);
    db.tenantClinics.push(record);
    Object.assign(org, { activeClinics: org.activeClinics + 1, updatedAt: now() });
    return ok(clinicView(record), { status: 201, message: 'Clinic added' });
  }),

  http.put(apiUrl(`${BASE}/:id/clinic-limit`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    if (!org) return orgNotFound();
    const { clinicLimit } = await request.json();
    if (
      !Number.isInteger(clinicLimit) ||
      clinicLimit < Math.max(1, org.activeClinics) ||
      clinicLimit > MAX_CLINIC_LIMIT
    ) {
      return badRequest([
        clinicLimit < org.activeClinics
          ? `clinicLimit must not be below the ${org.activeClinics} active clinics`
          : `clinicLimit must be between 1 and ${MAX_CLINIC_LIMIT}`,
      ]);
    }
    Object.assign(org, { clinicLimit, updatedAt: now() });
    return ok(org, { message: 'Clinic limit updated' });
  }),

  http.put(apiUrl(`${BASE}/:id/permissions`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    if (!org) return orgNotFound();
    const { permissions } = await request.json();
    if (!validPermissions(permissions))
      return badRequest(['permissions must be organization feature permissions']);
    Object.assign(org, { enabledPermissions: withAdministration(permissions), updatedAt: now() });
    return ok(
      { organizationId: org.id, enabledPermissions: org.enabledPermissions },
      { message: 'Organization permissions updated' },
    );
  }),

  http.post(apiUrl(`${BASE}/:id/suspend`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    if (!org) return orgNotFound();
    if (org.status === 'suspended')
      return apiError(409, 'invalid_state', 'The organization is already suspended');
    Object.assign(org, { status: 'suspended', updatedAt: now() });
    return ok(org, { message: 'Organization suspended' });
  }),

  http.post(apiUrl(`${BASE}/:id/reactivate`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    if (!org) return orgNotFound();
    if (org.status !== 'suspended')
      return apiError(409, 'invalid_state', 'The organization is not suspended');
    Object.assign(org, { status: 'active', updatedAt: now() });
    return ok(org, { message: 'Organization reactivated' });
  }),

  http.get(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    return org ? ok(org, { message: 'Organization' }) : orgNotFound();
  }),

  http.patch(apiUrl(`${BASE}/:id`), async ({ request, params }) => {
    const error = await denied(request);
    if (error) return error;
    const org = findOrg(params.id);
    if (!org) return orgNotFound();
    const { name } = await request.json();
    if (blank(name)) return badRequest(['name should not be empty']);
    Object.assign(org, { name: name.trim(), updatedAt: now() });
    return ok(org, { message: 'Organization renamed' });
  }),
];
