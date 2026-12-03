import { http } from 'msw';
import { getMockOrganizationCode } from '../auth/authMock';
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
import { ORG_PERMISSION_CATALOGUE } from '../data/organizationAccess';
// Registers db.tenants / tenantClinics / tenantMembers / tenantRoles.
import '../data/tenants';
import {
  addressDetails,
  locationError,
  phoneError,
  phonesView,
  storePhones,
} from './locationHandlers';

/**
 * The signed-in organization's own administration API (`/permissions`, `/roles`, `/clinics`,
 * `/members`), in the real API's shapes. Used by tests and the offline mock-auth mode. The
 * organization is the mock session's one, or Riverbend when there is no mock session.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^[a-z0-9-]{2,40}$/;
const blank = (value) => value === undefined || value === null || String(value).trim() === '';
const now = () => new Date().toISOString();

const currentOrg = () => {
  const code = getMockOrganizationCode() ?? 'riverbend';
  return db.tenants.find((org) => org.code === code) ?? db.tenants[0];
};

/** Runs `handle(org, context)` for a signed-in request. */
const withOrg = (handle) => async (context) => {
  await latency();
  if (!isAuthorized(context.request)) return unauthorized();
  return handle(currentOrg(), context);
};

const notFound = () => apiError(404, 'not_found', 'Not found in your organization');

/* ------------------------------------------------------------------ views */

const orgRoles = (org) => db.tenantRoles.filter((role) => role.organizationId === org.id);
const orgClinics = (org) => db.tenantClinics.filter((clinic) => clinic.organizationId === org.id);
const orgMembers = (org) => db.tenantMembers.filter((member) => member.organizationId === org.id);

const effective = (org, role) =>
  role.locked
    ? [...org.enabledPermissions]
    : role.permissions.filter((key) => org.enabledPermissions.includes(key));

const roleView = (org, { organizationId: _organizationId, ...role }) => ({
  ...role,
  effectivePermissions: effective(org, role),
  memberCount: orgMembers(org).filter((member) => member.roles.some((item) => item.id === role.id))
    .length,
});

const clinicView = (org, { organizationId: _organizationId, ...clinic }) => ({
  ...clinic,
  profile: phonesView(clinic.profile ?? {}),
  memberCount: orgMembers(org).filter(
    (member) =>
      member.branchAccess.mode === 'all' || member.branchAccess.clinicIds.includes(clinic.id),
  ).length,
});

const memberView = (org, { organizationId: _organizationId, createdAt: _createdAt, ...member }) => {
  const fromRoles = orgRoles(org)
    .filter((role) => member.roles.some((item) => item.id === role.id))
    .flatMap((role) => effective(org, role));
  return {
    ...member,
    permissions: member.isOrgAdmin
      ? [...org.enabledPermissions]
      : [
          ...new Set([
            ...fromRoles,
            ...member.extraPermissions.filter((key) => org.enabledPermissions.includes(key)),
          ]),
        ],
  };
};

/* ------------------------------------------------------------- validation */

const permissionDetails = (org, permissions, field = 'permissions') => {
  if (!Array.isArray(permissions)) return [`${field} must be an array`];
  return permissions.every((key) => org.enabledPermissions.includes(key))
    ? []
    : [`${field} must be enabled for the organization`];
};

/** Resolves a member's access fields; returns `{ details }` or the values to store. */
const readAccess = (org, body, current = {}) => {
  const details = [];
  const result = {};
  if (body.roleIds !== undefined) {
    const picked = orgRoles(org).filter((role) => body.roleIds?.includes?.(role.id));
    if (!Array.isArray(body.roleIds) || body.roleIds.length === 0)
      details.push('roleIds should not be empty');
    else if (picked.length !== body.roleIds.length) details.push('roleIds must be existing roles');
    else result.roles = picked.map(({ id, code, name }) => ({ id, code, name }));
  }
  if (body.extraPermissions !== undefined)
    details.push(...permissionDetails(org, body.extraPermissions, 'extraPermissions'));
  if (body.branchAccess !== undefined) {
    const { mode, clinicIds = [] } = body.branchAccess ?? {};
    const known = orgClinics(org).map((clinic) => clinic.id);
    if (!['all', 'selected'].includes(mode))
      details.push('branchAccess.mode must be all or selected');
    else if (mode === 'selected' && clinicIds.length === 0)
      details.push('branchAccess.clinicIds should not be empty');
    else if (!clinicIds.every((id) => known.includes(id)))
      details.push('branchAccess.clinicIds must be clinics of the organization');
    else result.branchAccess = { mode, clinicIds: mode === 'all' ? [] : [...clinicIds] };
  }
  if (details.length) return { details };
  // Extras are stored without what the roles already give.
  const roles = result.roles ?? current.roles ?? [];
  const fromRoles = new Set(
    orgRoles(org)
      .filter((role) => roles.some((item) => item.id === role.id))
      .flatMap((role) => effective(org, role)),
  );
  const extras = body.extraPermissions ?? current.extraPermissions;
  if (extras) result.extraPermissions = extras.filter((key) => !fromRoles.has(key));
  return { values: result };
};

/** `imageId` (optional, null clears it) must be a file uploaded with POST /files. */
const imageDetails = (body) =>
  body.imageId === undefined ||
  body.imageId === null ||
  (db.files ?? []).some((file) => file.id === body.imageId)
    ? []
    : ['imageId must be an uploaded file'];

const clinicDetails = (clinic, { withCode }) => {
  const details = [];
  if (withCode && !CODE.test(clinic.code ?? ''))
    details.push('code must match /^[a-z0-9-]{2,40}$/');
  if (blank(clinic.name)) details.push('name should not be empty');
  if (blank(clinic.timezone)) details.push('timezone must be an IANA time zone');
  details.push(...addressDetails(clinic.profile?.address));
  return details;
};

export const organizationHandlers = [
  http.get(
    apiUrl('/permissions'),
    withOrg((org) =>
      ok(
        ORG_PERMISSION_CATALOGUE.filter((item) => org.enabledPermissions.includes(item.key)),
        { message: 'Permissions' },
      ),
    ),
  ),

  /* ---------------------------------------------------------------- roles */

  http.get(
    apiUrl('/roles'),
    withOrg((org) =>
      ok(
        orgRoles(org).map((role) => roleView(org, role)),
        { message: 'Roles' },
      ),
    ),
  ),

  http.post(
    apiUrl('/roles'),
    withOrg(async (org, { request }) => {
      const { name, description = '', permissions } = await request.json();
      const details = [
        ...(blank(name) ? ['name should not be empty'] : []),
        ...permissionDetails(org, permissions),
        ...(Array.isArray(permissions) && permissions.length === 0
          ? ['permissions should not be empty']
          : []),
      ];
      if (details.length) return badRequest(details);
      if (orgRoles(org).some((role) => role.name.toLowerCase() === name.trim().toLowerCase()))
        return apiError(409, 'role_name_taken', 'A role with this name already exists');
      const role = {
        id: nextId(db.tenantRoles, 'RL-', 9000),
        organizationId: org.id,
        code: name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_'),
        name: name.trim(),
        description,
        permissions: [...permissions],
        isDefault: false,
        locked: false,
        createdAt: now(),
      };
      db.tenantRoles.push(role);
      return ok(roleView(org, role), { status: 201, message: 'Role created' });
    }),
  ),

  http.get(
    apiUrl('/roles/:id'),
    withOrg((org, { params }) => {
      const role = orgRoles(org).find((item) => item.id === params.id);
      return role ? ok(roleView(org, role), { message: 'Role' }) : notFound();
    }),
  ),

  http.patch(
    apiUrl('/roles/:id'),
    withOrg(async (org, { params, request }) => {
      const role = orgRoles(org).find((item) => item.id === params.id);
      if (!role) return notFound();
      if (role.locked) return apiError(403, 'role_locked', "The Owner role can't be changed");
      const { name, description, permissions } = await request.json();
      const details = [
        ...(name !== undefined && blank(name) ? ['name should not be empty'] : []),
        ...(permissions !== undefined ? permissionDetails(org, permissions) : []),
        ...(Array.isArray(permissions) && permissions.length === 0
          ? ['permissions should not be empty']
          : []),
      ];
      if (details.length) return badRequest(details);
      if (name !== undefined) role.name = name.trim();
      if (description !== undefined) role.description = description;
      if (permissions !== undefined) {
        // Keep template permissions the platform hasn't enabled for the organization yet.
        const dormant = role.permissions.filter((key) => !org.enabledPermissions.includes(key));
        role.permissions = [...new Set([...permissions, ...dormant])];
      }
      orgMembers(org).forEach((member) => {
        member.roles = member.roles.map((item) =>
          item.id === role.id ? { ...item, name: role.name } : item,
        );
      });
      return ok(roleView(org, role), { message: 'Role updated' });
    }),
  ),

  http.delete(
    apiUrl('/roles/:id'),
    withOrg((org, { params }) => {
      const role = orgRoles(org).find((item) => item.id === params.id);
      if (!role) return notFound();
      if (role.locked) return apiError(403, 'role_locked', "The Owner role can't be deleted");
      if (role.isDefault) return apiError(409, 'default_role', "Default roles can't be deleted");
      const holders = roleView(org, role).memberCount;
      if (holders > 0)
        return apiError(
          409,
          'role_in_use',
          `${holders} ${holders === 1 ? 'user has' : 'users have'} this role. Give them another role first.`,
        );
      db.tenantRoles.splice(db.tenantRoles.indexOf(role), 1);
      return ok(null, { message: 'Role deleted' });
    }),
  ),

  /* -------------------------------------------------------------- clinics */

  http.get(
    apiUrl('/clinics'),
    withOrg((org) =>
      ok(
        orgClinics(org).map((clinic) => clinicView(org, clinic)),
        { message: 'Clinics' },
      ),
    ),
  ),

  http.post(
    apiUrl('/clinics'),
    withOrg(async (org, { request }) => {
      const clinic = await request.json();
      const details = [...clinicDetails(clinic, { withCode: true }), ...imageDetails(clinic)];
      if (details.length) return badRequest(details);
      const badLocation =
        locationError(clinic.profile?.address) ?? phoneError(clinic.profile ?? {}, 'profile.');
      if (badLocation) return badLocation;
      if (org.activeClinics >= org.clinicLimit)
        return apiError(
          409,
          'clinic_limit_reached',
          `Clinic limit reached (${org.activeClinics} of ${org.clinicLimit}). Ask the platform team to raise your limit.`,
        );
      if (orgClinics(org).some((item) => item.code === clinic.code))
        return apiError(409, 'clinic_exists', 'A clinic with this code already exists');
      const record = {
        id: nextId(db.tenantClinics, 'CL-', 2000),
        organizationId: org.id,
        code: clinic.code,
        name: clinic.name.trim(),
        timezone: clinic.timezone,
        status: 'active',
        profile: storePhones(clinic.profile ?? {}),
        imageId: clinic.imageId ?? null,
        hours: [],
        memberCount: 0,
        primary: false,
      };
      db.tenantClinics.push(record);
      org.activeClinics += 1;
      return ok(clinicView(org, record), { status: 201, message: 'Clinic added' });
    }),
  ),

  http.patch(
    apiUrl('/clinics/:id'),
    withOrg(async (org, { params, request }) => {
      const clinic = orgClinics(org).find((item) => item.id === params.id);
      if (!clinic) return notFound();
      const body = await request.json();
      if (body.code !== undefined) return badRequest(['code should not exist']);
      const details = [
        ...clinicDetails({ ...clinic, ...body }, { withCode: false }),
        ...imageDetails(body),
      ];
      if (details.length) return badRequest(details);
      const badLocation =
        locationError(body.profile?.address) ?? phoneError(body.profile ?? {}, 'profile.');
      if (badLocation) return badLocation;
      const next = body.status ?? clinic.status;
      if (!['active', 'inactive'].includes(next))
        return badRequest(['status must be one of the following values: active, inactive']);
      if (next !== clinic.status) {
        if (next === 'inactive' && clinic.primary)
          return apiError(409, 'primary_clinic', "The primary clinic can't be deactivated");
        if (next === 'active' && org.activeClinics >= org.clinicLimit)
          return apiError(
            409,
            'clinic_limit_reached',
            `Clinic limit reached (${org.activeClinics} of ${org.clinicLimit}).`,
          );
        org.activeClinics += next === 'active' ? 1 : -1;
      }
      Object.assign(clinic, {
        name: (body.name ?? clinic.name).trim(),
        timezone: body.timezone ?? clinic.timezone,
        profile: body.profile ? storePhones(body.profile, clinic.profile ?? {}) : clinic.profile,
        imageId: body.imageId === undefined ? (clinic.imageId ?? null) : body.imageId,
        status: next,
      });
      return ok(clinicView(org, clinic), { message: 'Clinic updated' });
    }),
  ),

  /* -------------------------------------------------------------- members */

  http.get(
    apiUrl('/members'),
    withOrg((org, { request }) => {
      const search = new URL(request.url).searchParams;
      const clinicId = search.get('clinicId');
      const roleId = search.get('roleId');
      const rows = orgMembers(org)
        .filter(
          (member) =>
            !clinicId ||
            member.branchAccess.mode === 'all' ||
            member.branchAccess.clinicIds.includes(clinicId),
        )
        .filter((member) => !roleId || member.roles.some((role) => role.id === roleId));
      const { data, meta } = queryCollection(rows, search, {
        searchFields: ['fullName', 'email'],
        filterFields: ['status'],
        defaultSort: { field: 'fullName', order: 'asc' },
      });
      return ok(
        data.map((member) => memberView(org, member)),
        { meta, message: 'Members' },
      );
    }),
  ),

  http.post(
    apiUrl('/members'),
    withOrg(async (org, { request }) => {
      const body = await request.json();
      const details = [];
      if (blank(body.fullName)) details.push('fullName should not be empty');
      if (!EMAIL.test(body.email ?? '')) details.push('email must be an email');
      if (String(body.temporaryPassword ?? '').length < 12)
        details.push('temporaryPassword must be at least 12 characters');
      const access = readAccess(org, {
        roleIds: body.roleIds ?? [],
        extraPermissions: body.extraPermissions ?? [],
        branchAccess: body.branchAccess,
      });
      details.push(...(access.details ?? []), ...imageDetails(body));
      if (details.length) return badRequest(details);
      const email = body.email.trim().toLowerCase();
      if (db.tenantMembers.some((member) => member.email === email))
        return apiError(409, 'email_in_use', 'This email already has an account');
      const serial = String(orgMembers(org).length + 1).padStart(3, '0');
      const credentialType = body.credentialType ?? 'none';
      const member = {
        membershipId: `MB-${org.id.slice(3)}-N${serial}`,
        userId: `U-${org.id.slice(3)}-N${serial}`,
        organizationId: org.id,
        email,
        fullName: body.fullName.trim(),
        status: 'active',
        isOrgAdmin: false,
        ...access.values,
        credentialType,
        credential: {
          kind: credentialType,
          licenseStatus: credentialType === 'none' ? 'not_required' : 'valid',
          verified: false,
          warnings: [],
        },
        workHours: [],
        imageId: body.imageId ?? null,
        mustChangePassword: true,
        mfaEnrolled: false,
        createdAt: now(),
      };
      db.tenantMembers.push(member);
      org.memberCount += 1;
      return ok(memberView(org, member), { status: 201, message: 'Member created' });
    }),
  ),

  http.patch(
    apiUrl('/members/:id/access'),
    withOrg(async (org, { params, request }) => {
      const member = orgMembers(org).find((item) => item.membershipId === params.id);
      if (!member) return notFound();
      const body = await request.json();
      const access = readAccess(org, body, member);
      const details = [
        ...(access.details ?? []),
        ...imageDetails(body),
        ...(body.fullName !== undefined && blank(body.fullName)
          ? ['fullName should not be empty']
          : []),
      ];
      if (details.length) return badRequest(details);
      Object.assign(member, access.values);
      if (body.fullName !== undefined) member.fullName = body.fullName.trim();
      if (body.imageId !== undefined) member.imageId = body.imageId;
      return ok(memberView(org, member), { message: 'Access updated' });
    }),
  ),

  ...['suspend', 'reactivate'].map((action) =>
    http.post(
      apiUrl(`/members/:id/${action}`),
      withOrg((org, { params }) => {
        const member = orgMembers(org).find((item) => item.membershipId === params.id);
        if (!member) return notFound();
        const next = action === 'suspend' ? 'suspended' : 'active';
        if (member.status === next)
          return apiError(409, 'invalid_state', `The member is already ${next}`);
        if (next === 'suspended' && member.roles.some((role) => role.code === 'owner'))
          return apiError(403, 'owner_protected', "The owner can't be suspended");
        member.status = next;
        return ok(memberView(org, member), { message: `Member ${next}` });
      }),
    ),
  ),
];
