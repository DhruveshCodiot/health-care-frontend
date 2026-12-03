# Backend brief: platform console access, tenants, and organization roles

Written for the backend / API team (and any AI coding assistant they use). Paste this whole file as the task description.

---

## Your task

The frontend (`D:\Healthcare\frontend`) has screens built against a mock API that are now waiting on the real API. Extend the **existing** FlowEHR API (`/api/v1`, same codebase, conventions and middleware) so these screens can switch from the mock to the real API:

1. **Platform console access.** Platform roles with a module × action permission grid, and platform staff who get a role plus optional extra permissions, with active/inactive status.
2. **Tenants (organizations) for the platform.** Extend the existing `/platform/organizations` endpoints: details, stats, suspend/reactivate, clinic limit, clinics, members, and a tenant dashboard.
3. **Organization roles and users.** When an organization is created, seed default roles **Owner**, **Clinic Manager** and **Doctor**. Their default permissions are limited by what the platform enabled for the organization. The organization can still add its own roles. When it adds a user, the role's default permissions are shown and extra permissions can be added on top.

Most of part 3 already exists (roles, `extraPermissions`, `isOrgAdmin`). Reuse it. Don't build parallel endpoints for anything this brief marks **exists**.

The frontend's mock implementation is the reference behaviour for parts 1 and 2:
- `src/mocks/handlers/platformHandlers.js` (platform roles, staff, dashboard)
- `src/mocks/handlers/tenantHandlers.js` (tenants)
- `src/constants/platformPermissions.js` (the platform permission list)

Where this brief and the mock differ, **this brief wins**. It follows the real API's conventions, and the frontend will be adapted to it.

---

## 1. Conventions: follow what the API already does

| Topic | Rule (same as existing endpoints) |
|---|---|
| Base path | `/api/v1` |
| Success body | `{ "data": …, "message": "…" }`. Lists add `meta` (see below). |
| Error body | `{ "error": { "code": "snake_case_code", "message": "…", "details": ["…"], "correlationId": "uuid" } }` |
| Validation | **400**, with `details` = one string per problem, **starting with the property path**, e.g. `"organization.code must match /^[a-z0-9-]{2,40}$/"`. The frontend maps the first word of each detail to the form field, so nested paths must be dotted (`admin.email`, `clinic.timezone`). |
| Other errors | 401 not signed in; 403 not permitted / CSRF / `reauthentication_required`; 404 not found; 409 conflicts with current state |
| Unknown fields | Rejected with 400 (as today) |
| Sensitive writes | Require re-authentication in the last 15 minutes, otherwise `403 reauthentication_required` (as for members and roles today) |
| CSRF, cookies, payload encryption | Unchanged. All new endpoints sit behind the same middleware. |
| Changes to access | Apply on the user's next request (as for roles today) |
| Audit | Every write records an audit event (actor, action, target, changes), like `member.roles_change` today |

### List query parameters (new, for every list endpoint in this brief)

The frontend tables do server-side search, filter, sort and pagination:

```
GET /api/v1/platform/staff?page=1&limit=25&search=sofia&status=active&roleId=…&sortBy=fullName&sortOrder=asc
```

| Param | Rule |
|---|---|
| `page` | ≥ 1, default 1 |
| `limit` | 1–200, default 25 |
| `search` | case-insensitive contains, over the fields listed per endpoint |
| `sortBy` / `sortOrder` | whitelisted fields per endpoint / `asc` \| `desc` |
| filters | exact match, listed per endpoint |

```json
{
  "data": [ … ],
  "message": "OK",
  "meta": { "page": 1, "limit": 25, "total": 42, "totalPages": 2 }
}
```

Please add the same parameters to the existing `GET /members`, `GET /roles` and `GET /platform/organizations`. Today they return everything without `meta`.

---

## 2. Part A: platform console roles and staff (new)

### 2.1 What exists today and what changes

Today a platform user is just `user.isSuperAdmin = true`, which means "every permission in every organization". That stays true for the **Super Admin** role only.

Other platform staff (Support Agent, Onboarding Specialist…) must **not** get `isSuperAdmin`. They get a platform role and can reach only `/platform/*` endpoints their permissions allow. They can never call organization endpoints such as `/members` or `/patients` directly.

### 2.2 Platform permission catalogue (fixed list, 20 keys)

Format `module.action`. Every non-`view` action **implies `view`** of the same module. The server normalises this: when it receives `tenants.create`, it stores `tenants.view` too.

| Module key | Label | view | create | edit | delete | status |
|---|---|:-:|:-:|:-:|:-:|:-:|
| `dashboard` | Tenant dashboard | ✓ | | | | |
| `tenants` | Tenants | ✓ | ✓ | ✓ | | ✓ (suspend / reactivate) |
| `clinics` | Clinics | ✓ | ✓ (add clinic) | ✓ (clinic limit) | | |
| `modules` | Module access | ✓ | | ✓ (enabled permissions) | | |
| `staff` | Platform staff | ✓ | ✓ | ✓ | ✓ | ✓ (activate / deactivate) |
| `roles` | Roles & permissions | ✓ | ✓ | ✓ | ✓ | ✓ (activate / deactivate) |

All 20 keys:

```
dashboard.view
tenants.view tenants.create tenants.edit tenants.status
clinics.view clinics.create clinics.edit
modules.view modules.edit
staff.view staff.create staff.edit staff.delete staff.status
roles.view roles.create roles.edit roles.delete roles.status
```

`GET /api/v1/platform/console-permissions` (permission `roles.view` or `staff.view`) returns the grid so the UI doesn't hard-code it:

```json
{
  "data": [
    { "module": "tenants", "label": "Tenants", "description": "Organizations on the platform",
      "actions": ["view", "create", "edit", "status"] }
  ],
  "message": "OK"
}
```

> Don't reuse `GET /platform/permissions`. It already returns the **organization** feature-permission catalogue (see Part B).

### 2.3 Data model (suggested)

**`platform_roles`**

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `name` | string | 2–40 chars, unique (case-insensitive) |
| `description` | string | ≤ 160 chars, may be empty |
| `permissions` | string[] | keys from 2.2, normalised (view implied), ≥ 1 |
| `status` | `active` \| `inactive` | |
| `system` | boolean | `true` only for the seeded **Super Admin** role |
| `createdAt`, `updatedAt` | datetime | |

**`platform_memberships`** (one per platform staff user; links to the existing `users` record)

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `userId` | string | existing user; `fullName` and `email` live on the user |
| `phone` | string | optional, same phone rule as clinics |
| `title` | string | job title, ≤ 60 chars, optional |
| `platformRoleId` | string | |
| `extraPermissions` | string[] | granted on top of the role; **store only keys the role doesn't already give** |
| `status` | `active` \| `suspended` | UI labels: Active / Inactive |
| `isOwner` | boolean | `true` for the first, seeded Super Admin; can't be suspended, deleted or demoted |
| `createdAt`, `updatedAt`, `lastActiveAt` | datetime | |

**Effective platform permissions** = role permissions ∪ `extraPermissions`.

**Seed:** one `system` role **Super Admin** with all 20 keys. Give the existing super admin user(s) a membership with that role, and `isOwner: true` for the first one.

### 2.4 Session changes: `GET /auth/session` and the login responses

Add to `user` (new fields marked ★):

```json
"user": {
  "id": "…",
  "email": "sofia@platform.example",
  "fullName": "Sofia Marin",
  "isSuperAdmin": false,
  "isPlatformStaff": true,                                         // ★ has an active platform membership
  "platformRole": { "id": "…", "name": "Support Agent" },          // ★ null when not platform staff
  "platformPermissions": ["dashboard.view", "tenants.view", "tenants.status", "clinics.view", "modules.view"],  // ★ effective; [] when not platform staff
  "roles": [],
  "permissions": []
}
```

- Super Admin role → `isSuperAdmin: true`, `platformPermissions` = all 20 keys.
- A suspended membership, or a membership whose role is `inactive`, can't sign in to the platform. Use **the same response the API already gives a suspended member** (don't reveal more at login than today). Existing sessions of such a user end on their next request.

### 2.5 Platform roles endpoints

| Method | Path | Permission | Re-auth |
|---|---|---|:-:|
| GET | `/platform/roles` | `roles.view` | |
| GET | `/platform/roles/{roleId}` | `roles.view` | |
| POST | `/platform/roles` | `roles.create` | ✓ |
| PATCH | `/platform/roles/{roleId}` | `roles.edit` | ✓ |
| POST | `/platform/roles/{roleId}/deactivate` | `roles.status` | ✓ |
| POST | `/platform/roles/{roleId}/activate` | `roles.status` | ✓ |
| DELETE | `/platform/roles/{roleId}` | `roles.delete` | ✓ |

List: `search` over name, description; filter `status`; `sortBy` name | createdAt | staffCount; default `createdAt asc`.

**RoleView**

```json
{
  "id": "…",
  "name": "Support Agent",
  "description": "Helps tenants day to day; can suspend and reactivate.",
  "permissions": ["dashboard.view", "tenants.view", "tenants.status", "clinics.view", "modules.view"],
  "status": "active",
  "system": false,
  "staffCount": 3,
  "activeStaffCount": 2,
  "createdAt": "2026-11-02T09:00:00.000Z",
  "updatedAt": "2026-11-20T15:12:00.000Z"
}
```

**Create / edit body** (PATCH: every field optional):

```json
{ "name": "Support Agent", "description": "…", "permissions": ["tenants.status", "clinics.view"] }
```

Rules:
- Unknown key → 400 `permissions …`. Empty list → 400.
- Duplicate name → 409 `role_name_taken`.
- Store and return the normalised list (with implied `view`).
- You can only grant permissions **you hold yourself**, as for organization roles today. Super Admin holds all of them.
- `system` role (Super Admin): edit, deactivate and delete → 403 `role_locked`.
- Delete while any staff hold the role → 409 `role_in_use`, message e.g. `"3 staff members have this role. Give them another role first."`
- Deactivate: holders lose platform access on their next request. Their memberships keep their own status.

### 2.6 Platform staff endpoints

| Method | Path | Permission | Re-auth |
|---|---|---|:-:|
| GET | `/platform/staff/stats` | `staff.view` | |
| GET | `/platform/staff` | `staff.view` | |
| GET | `/platform/staff/{membershipId}` | `staff.view` | |
| POST | `/platform/staff` | `staff.create` | ✓ |
| PATCH | `/platform/staff/{membershipId}` | `staff.edit` | ✓ |
| POST | `/platform/staff/{membershipId}/suspend` | `staff.status` | ✓ |
| POST | `/platform/staff/{membershipId}/reactivate` | `staff.status` | ✓ |
| POST | `/platform/staff/{membershipId}/temporary-password` | `staff.edit` | ✓ |
| POST | `/platform/staff/{membershipId}/mfa/reset` | `staff.edit` | ✓ |
| DELETE | `/platform/staff/{membershipId}` | `staff.delete` | ✓ |

List: `search` over fullName, email, title, role name; filters `status`, `roleId`; `sortBy` fullName | email | title | roleName | status | lastActiveAt; default `fullName asc`.

**Stats**

```json
{ "data": { "total": 9, "active": 7, "suspended": 2, "roles": 6, "activeRoles": 5 }, "message": "OK" }
```

**StaffView**

```json
{
  "membershipId": "…",
  "userId": "…",
  "fullName": "Elena Petrova",
  "email": "elena@platform.example",
  "phone": "+15551234567",
  "title": "Senior support engineer",
  "role": { "id": "…", "name": "Support Agent", "status": "active" },
  "extraPermissions": ["clinics.edit", "modules.edit"],
  "permissions": ["dashboard.view", "tenants.view", "tenants.status", "clinics.view", "clinics.edit", "modules.view", "modules.edit"],
  "status": "active",
  "isOwner": false,
  "mustChangePassword": false,
  "mfaEnrolled": true,
  "lastActiveAt": "2026-11-24T07:40:00.000Z",
  "createdAt": "2026-10-01T10:00:00.000Z",
  "updatedAt": "2026-11-24T08:00:00.000Z"
}
```

`permissions` is the effective set (role ∪ extras). The staff screen shows role permissions as locked ticks and `extraPermissions` as green "+ extra" ticks, and the list shows "+2 extra".

**Create body** (same password rules as `POST /members`):

```json
{
  "fullName": "Elena Petrova",
  "email": "elena@platform.example",
  "phone": "+15551234567",
  "title": "Senior support engineer",
  "platformRoleId": "…",
  "extraPermissions": ["clinics.edit", "modules.edit"],
  "status": "active",
  "temporaryPassword": "a-12+-char-temporary-password"
}
```

**Edit body:** any of `fullName`, `email`, `phone`, `title`, `platformRoleId`, `extraPermissions` (replaces the current list).

Rules:
- Email already used by any user → 409 `email_in_use`. One account per person, as for members.
- Role must exist and be `active` (keeping an already-held inactive role on edit is allowed) → 400 `platformRoleId …`.
- `extraPermissions`: unknown key → 400. Normalise (implied view). **Drop any key the role already gives** before storing. Return the stored list.
- Same as members today: you can only grant permissions you hold, and you **can't change your own access, status, or delete yourself** → 403 `cannot_change_own_access`.
- `isOwner` member: can't be suspended, deleted, or moved off Super Admin → 403 `owner_protected`.
- There must always be at least one **active** Super Admin. Suspending, deleting or demoting the last one → 409 `last_super_admin`.
- Temporary password: valid 7 days, must be changed at first login, then MFA, exactly as for members.
- Suspend: ends their sessions (like `revoke-sessions`).

---

## 3. Part B: tenants = organizations, for the platform (extend existing)

**Exists today:**
- `GET /platform/organizations`, `POST /platform/organizations`
- `PUT /platform/organizations/{id}/permissions`
- `GET /platform/permissions` (organization feature catalogue; the `alwaysEnabled` items are the Administration group)

Below, **★** marks new endpoints and fields. Access changes from "super admin" to the platform permission shown. Super Admin holds all of them, so nothing breaks.

| Method | Path | Permission | Re-auth |
|---|---|---|:-:|
| GET | `/platform/dashboard` ★ | `dashboard.view` | |
| GET | `/platform/organizations` (+ list params, + fields) | `tenants.view` | |
| GET | `/platform/organizations/stats` ★ | `tenants.view` | |
| GET | `/platform/organizations/code-availability?code=` ★ | `tenants.create` | |
| POST | `/platform/organizations` (+ fields, + default roles) | `tenants.create` | ✓ |
| GET | `/platform/organizations/{id}` ★ | `tenants.view` | |
| PATCH | `/platform/organizations/{id}` ★ (rename) | `tenants.edit` | ✓ |
| POST | `/platform/organizations/{id}/suspend` ★ | `tenants.status` | ✓ |
| POST | `/platform/organizations/{id}/reactivate` ★ | `tenants.status` | ✓ |
| GET | `/platform/organizations/{id}/members` ★ (read-only) | `tenants.view` | |
| GET | `/platform/organizations/{id}/clinics` ★ | `clinics.view` | |
| POST | `/platform/organizations/{id}/clinics` ★ | `clinics.create` | ✓ |
| PUT | `/platform/organizations/{id}/clinic-limit` ★ | `clinics.edit` | ✓ |
| GET | `/platform/permissions` | `modules.view` or `tenants.create` | |
| PUT | `/platform/organizations/{id}/permissions` | `modules.edit` | ✓ |
| GET | `/platform/role-templates` ★ (Part C) | `tenants.view` | |

### 3.1 OrganizationView (list and details)

Extend the existing view (`id`, `code`, `name`, `status`, `activeClinics` stay as they are):

```json
{
  "id": "…",
  "code": "riverbend",
  "name": "Riverbend Physical Therapy",
  "status": "active",
  "ownerActivated": false,
  "owner": { "userId": "…", "fullName": "Dana Brooks", "email": "dana@riverbend.example", "lastSignInAt": null },
  "primaryClinic": { "id": "…", "name": "Downtown", "city": "Austin" },
  "activeClinics": 1,
  "clinicLimit": 1,
  "memberCount": 4,
  "activeMemberCount": 3,
  "enabledPermissions": ["patients.demographics.read", "schedule.read", "…"],
  "createdAt": "2026-11-20T10:00:00.000Z",
  "updatedAt": "2026-11-21T09:00:00.000Z",
  "lastActiveAt": "2026-11-24T06:10:00.000Z"
}
```

- `ownerActivated` = the owner finished first sign-in (password changed and MFA set up). The UI shows **Invited** when `status = active` and `ownerActivated = false`.
- List: `search` over name, code, owner name, owner email, primary clinic name and city; filter `status`, plus `invited=true|false`; `sortBy` name | code | createdAt | activeClinics | memberCount; default `createdAt desc`. `enabledPermissions` may be left out of list rows.

### 3.2 Stats and code availability

```json
// GET /platform/organizations/stats
{ "data": { "total": 12, "active": 9, "invited": 2, "suspended": 1, "clinics": 17 }, "message": "OK" }

// GET /platform/organizations/code-availability?code=riverbend
{ "data": { "code": "riverbend", "available": false, "reason": "This workspace name is already taken" }, "message": "OK" }
```

`code` is the organization's URL segment: users sign in at `/<code>`. Also refuse reserved words (at least `platform`, `api`, `login`, `admin`, `auth`, `assets`) with a reason.

### 3.3 Create organization: changes to the existing `POST /platform/organizations`

Keep the current body and add the fields marked ★:

```json
{
  "organization": { "code": "riverbend", "name": "Riverbend Physical Therapy", "clinicLimit": 1 },
  "permissions": ["patients.demographics.read", "patients.demographics.write", "schedule.read", "schedule.write"],
  "clinic": {
    "code": "downtown",
    "name": "Downtown",
    "timezone": "America/Chicago",
    "profile": {
      "address": { "line1": "120 Main St", "city": "Austin", "state": "TX", "postalCode": "78701" },
      "phone": "+15125550100"
    }
  },
  "admin": { "email": "dana@riverbend.example", "fullName": "Dana Brooks", "temporaryPassword": "…" }
}
```

- ★ `organization.clinicLimit`: integer 1–50, **default 1**.
- ★ `clinic.profile`: optional, same `ClinicProfileDto` as `POST /clinics`.
- `permissions` becomes **optional**. When omitted, enable every feature permission. The Administration ones are always on, as today.
- ★ **Seed the default roles** (Part C) in the same transaction. The admin gets the **Owner** role and `isOrgAdmin: true`.
- Response: keep `CreatedOrganizationView` and add ★ `roles: [{ id, code, name }]` and ★ `organization` (the full OrganizationView).
- Code taken → 409 `organization_code_taken`. Email in use → 409 `email_in_use`.
- **Change this sentence in the current API docs:** "No roles are created: the organization defines its own."

### 3.4 Status, clinics and limit

- **Suspend:** members of the organization can't sign in, and their sessions end. Reactivate restores access. Suspending an already-suspended organization (or the reverse) → 409.
- **Clinic limit body** `{ "clinicLimit": 3 }`: integer from the organization's current clinic count to 50. Below the current count → 400 `clinicLimit The organization already has 2 clinics`.
- **`POST /platform/organizations/{id}/clinics`:** same body as `POST /clinics`. At the limit → 409 `clinic_limit_reached`, message `"Clinic limit reached (1 of 1). Raise the limit to add another clinic."`.
  - **Enforce the same limit on the organization's own `POST /clinics`.**
- **`GET …/clinics`:** `ClinicView[]` plus `memberCount` per clinic and `primary: true` on the first clinic.
- **`GET …/members`:** the same `MemberResponse` as `GET /members` (list params; filters `status`, `roleId`, `clinicId`), plus `lastActiveAt`. Read-only for the platform.

### 3.5 Module access = enabled permissions

The frontend "Modules" tab will be rebuilt on the existing model: `GET /platform/permissions` shows each `group` as a module with its permissions, and `PUT /platform/organizations/{id}/permissions` saves. No new endpoint is needed.

Please make sure:
- `PermissionInfoView` has a stable `group` key (e.g. `patients`, `scheduling`, `templates`) and a group label, so the UI can show and toggle whole groups.
- Turning permissions off immediately narrows every role and member in that organization. Turning them on again restores what the roles had, without anyone editing the roles (see 4.2).

### 3.6 Tenant dashboard: `GET /platform/dashboard`

One call for the whole page; computed on request, cacheable for about 60 s.

```json
{
  "data": {
    "generatedAt": "2026-11-24T08:00:00.000Z",
    "summary": {
      "organizations": 12, "newThisMonth": 2,
      "active": 9, "invited": 2, "suspended": 1,
      "clinicsUsed": 17, "clinicCapacity": 24,
      "members": 140, "activeMembers": 121
    },
    "growth": [ { "month": "2026-03", "label": "Mar", "organizations": 4, "added": 1 } ],
    "status": [ { "status": "active", "value": 9 }, { "status": "invited", "value": 2 }, { "status": "suspended", "value": 1 } ],
    "permissionAdoption": [ { "group": "scheduling", "label": "Scheduling", "enabled": 10, "percent": 91 } ],
    "clinicUsage": [ { "id": "…", "name": "Riverbend Physical Therapy", "used": 3, "limit": 3 } ],
    "attention": [ { "id": "…", "name": "Lakeside Rehab", "reason": "Invite not accepted after 5 days", "tone": "warning" } ],
    "recent": [ { "id": "…", "name": "…", "code": "…", "status": "active", "ownerActivated": true, "ownerName": "…", "createdAt": "…" } ]
  },
  "message": "OK"
}
```

- `growth`: the last 9 calendar months, oldest first. `organizations` = total at month end; `added` = created in that month.
- `permissionAdoption`: per feature group, how many non-suspended organizations have at least one permission of that group enabled. Sorted by percent, descending.
- `clinicUsage`: the top 6 by used ÷ limit, then by used.
- `attention`, in this priority order:
  - suspended → `danger`, "Suspended - members cannot sign in"
  - invited ≥ 3 days → `warning`, "Invite not accepted after N days"
  - at the limit with limit > 1 → `info`, "At clinic limit (3 of 3)"
- `recent`: the 5 newest.

---

## 4. Part C: organization default roles, custom roles and users

### 4.1 What already exists (reuse it)

- Organization sign-in at `/<code>`: login → password change → MFA → active. The session carries `organization.enabledPermissions`, `organization.permissions`, `roleCodes` and `isOrgAdmin`.
- `GET /permissions`: what's enabled for the organization, with labels and groups.
- `GET /roles`, `POST /roles`, `PATCH /roles/{id}`, `DELETE /roles/{id}`: `permissions`, `effectivePermissions`, `memberCount`.
- `POST /members`, `PATCH /members/{id}/access`: `roleIds`, `extraPermissions`, `isOrgAdmin`, `branchAccess`. You can only grant what's enabled and what you hold, and you can't change your own access.

### 4.2 New: default roles seeded for every organization

Seed these three roles when an organization is created (3.3). Also backfill existing organizations with a one-off migration that skips any role `code` an organization already has.

| Role | `code` | Locked | Who gets it |
|---|---|:-:|---|
| Owner | `owner` | ✓ | The organization admin created with the organization (`isOrgAdmin: true`) |
| Clinic Manager | `clinic_manager` | | Runs one or more clinics: front office, staff, scheduling |
| Doctor | `doctor` | | Clinicians (pair with `credentialType` PT / PTA / MA) |

These codes matter: the frontend maps `owner` → administrator UI and `doctor` → clinician UI, and will add `clinic_manager`.

**Default permissions (template).** These are a proposal; product to confirm. ✓ = in the template.

| Permission | Owner | Clinic Manager | Doctor |
|---|:-:|:-:|:-:|
| `org.profile.read` | ✓ | ✓ | ✓ |
| `org.profile.manage` | ✓ | | |
| `settings.manage` | ✓ | | |
| `members.read` | ✓ | ✓ | |
| `members.create` | ✓ | ✓ | |
| `members.manage` | ✓ | ✓ | |
| `roles.read` | ✓ | ✓ | |
| `roles.manage` | ✓ | | |
| `sessions.manage` | ✓ | ✓ | |
| `audit.read` | ✓ | ✓ | |
| `patients.demographics.read` | ✓ | ✓ | ✓ |
| `patients.demographics.write` | ✓ | ✓ | ✓ |
| `patients.history.write` | ✓ | | ✓ |
| `patients.clinical.read` | ✓ | | ✓ |
| `patients.clinical.write` | ✓ | | ✓ |
| `intake.manage` | ✓ | ✓ | ✓ |
| `benefits.manage` | ✓ | ✓ | |
| `schedule.read` | ✓ | ✓ | ✓ |
| `schedule.write` | ✓ | ✓ | ✓ |
| `templates.read` | ✓ | ✓ | ✓ |
| `templates.manage` | ✓ | | |
| `codes.favorites.manage` | ✓ | | ✓ |
| `exports.run` | ✓ | ✓ | |

**"Based on the permissions the platform provided":**
- Store the **full template** on the seeded role (`permissions`).
- What members actually get is `effectivePermissions = permissions ∩ organization.enabledPermissions` (this field exists already).
- So if the platform hasn't enabled `patients.clinical.write` for an organization, its Doctors don't have it. When the platform enables it later, Doctors get it automatically, without anyone editing the role.
- Keep the templates in one server-side config. Expose them read-only so the tenant-create screen can preview "these roles will be created":

```json
// GET /api/v1/platform/role-templates
{
  "data": [
    { "code": "doctor", "name": "Doctor", "description": "Clinicians", "locked": false,
      "permissions": ["org.profile.read", "patients.demographics.read", "…"] }
  ],
  "message": "OK"
}
```

### 4.3 Changes to organization roles

Add to `RoleView`:

```json
{ "isDefault": true, "locked": false }
```

- New `GET /roles/{roleId}` (permission `roles.read`): one role, same view.
- **Owner** (`locked: true`): `PATCH` and `DELETE` → 403 `role_locked`. Its effective permissions are always everything enabled.
- **Clinic Manager / Doctor** (`isDefault: true`):
  - They can be renamed and their permissions edited like any role. Their `code` doesn't change.
  - `DELETE` → 409 `default_role`.
  - Optional: `POST /roles/{roleId}/reset` restores the template.
- **Dormant permissions:** the existing rule "permissions must be enabled for the organization" stays for what the admin sends. On `PATCH`, store `sent ∪ (stored − enabled)`, so template permissions that aren't enabled yet aren't lost just because the UI can't show them.
- **Custom roles** (`isDefault: false`): unchanged. The organization creates them from enabled permissions only.

### 4.4 Adding a user: role defaults plus extra permissions (exists; confirm behaviour)

UI flow that the existing endpoints must support:
1. The admin opens "Add user". The UI loads `GET /roles` and `GET /permissions`.
2. The admin picks a role. The UI shows that role's `effectivePermissions` as **locked ticks**.
3. The admin may tick extra permissions. These are sent as `extraPermissions`.
4. `POST /members` with `roleIds`, `extraPermissions`, `branchAccess` and `credentialType`. Edits go through `PATCH /members/{id}/access`.

Please confirm or adjust:
- Store `extraPermissions` **without** keys that the member's roles already give, and return them that way. The UI shows "+N extra" from this list.
- `MemberResponse.permissions` = (∪ of role effective permissions) ∪ (extras ∩ enabled), or every enabled permission when `isOrgAdmin`.
- Add list params to `GET /members`: `search` over fullName and email; filters `status`, `roleId`, `clinicId`; `sortBy` fullName | email | status.
- Add `lastActiveAt` to `MemberResponse`.

---

## 5. Done when (acceptance checks)

**Platform**
- [ ] A Super Admin signs in → `isSuperAdmin: true`, `isPlatformStaff: true`, `platformPermissions` = all 20 keys.
- [ ] A Support Agent signs in → `isSuperAdmin: false`, `platformPermissions` = the role ∪ extras. `GET /platform/roles` → 403. `POST /platform/organizations/{id}/suspend` → 200. `GET /members` → 403.
- [ ] Granting `tenants.create` stores `tenants.view` too. Extras already in the role aren't stored.
- [ ] Editing or deleting Super Admin → 403. Deleting a role that staff hold → 409. Suspending the last active Super Admin → 409. Suspending the owner → 403. Changing your own access → 403.
- [ ] A suspended staff member, or one whose role is inactive, can't sign in; their open session stops working.

**Organizations**
- [ ] A create without `clinicLimit` gets 1. Adding a second clinic (platform or organization side) → 409 `clinic_limit_reached`. After raising the limit to 2 → 201.
- [ ] Lowering the limit below the clinic count → 400.
- [ ] A new organization has the roles Owner, Clinic Manager and Doctor. The admin holds Owner with `isOrgAdmin: true`.
- [ ] With `patients.clinical.write` disabled, the Doctor's `effectivePermissions` lacks it. Enabling it adds it, with no role edit.
- [ ] Suspending an organization blocks its members' sign-in; reactivating restores it.
- [ ] Every list endpoint honours `page`, `limit`, `search`, `sortBy`, `sortOrder` and its filters, and returns `meta`.

**Organization users**
- [ ] `POST /members` with role Doctor and `extraPermissions: ["exports.run", "schedule.read"]` → stored extras `["exports.run"]`; `permissions` includes both.
- [ ] Editing Owner → 403. Deleting Doctor → 409. Editing Doctor's permissions keeps dormant template permissions.
- [ ] Every write in this brief creates an audit event.

---

## 6. What the frontend will change once this ships (for your awareness)

- Paths: `/platform/tenants…` → `/platform/organizations…`; `workspace` → `code`; staff `name`/`roleId`/`password` → `fullName`/`platformRoleId`/`temporaryPassword`; `requirePasswordChange` is dropped (the API always requires the change).
- Status: staff `suspended` shown as "Inactive"; status changes use `suspend`/`reactivate`; roles use `activate`/`deactivate`.
- Routing: platform console for `isPlatformStaff`; permissions from `platformPermissions`.
- Modules tab built from `GET /platform/permissions` groups.
- A re-authenticate dialog for `403 reauthentication_required`.
- `clinic_manager` added to the role mapping.

## 7. Open questions for the backend team

1. Are the Clinic Manager and Doctor templates in 4.2 right for your PT/PTA/MA clinics? Product should sign off.
2. Should an organization be able to delete the Doctor or Clinic Manager role if it never uses it? This brief says no (409).
3. The tenant-create form collects a **country**, but `AddressDto` has none (US-only today). Should we add `country`, or drop it from the form?
4. Platform-level audit (roles and staff changes have no `organizationId`): should these go in the same audit store with `organizationId: null`, plus a `GET /platform/audit-events` later?
