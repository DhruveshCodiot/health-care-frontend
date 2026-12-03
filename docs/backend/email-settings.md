# Backend brief: e-mail configuration (SMTP / Amazon SES), platform and per tenant

Written for the backend / API team (and any AI coding assistant they use). Paste this whole file as the task description.

---

## Your task

The frontend (`D:\Healthcare\frontend`) has two screens built against a mock API. They are waiting on the real API. Extend the **existing** FlowEHR API (`/api/v1`, same codebase, conventions and middleware) so they can switch to it, and so the API actually sends e-mail with these settings.

1. **Store e-mail settings.**
   - One set for the **platform**.
   - One optional set per **organization** (tenant).
   - Providers: **SMTP** and **Amazon SES**.
2. **Endpoints** to read, save and test those settings (section 3).
3. **Send e-mail with them** (section 5):
   - Creating an organization e-mails the owner an invitation, sent with the **platform** settings.
   - Creating an organization member (`POST /members`) e-mails the new user an invitation, sent with **that organization's** settings, or the platform's when it has none.
   - Password resets and other organization e-mail follow the same rule.

The screens:

- **Settings → Email configuration** (platform console). This is the platform sender. It is used for new tenant owner invitations, platform staff e-mail, and as the default for every organization without its own settings.
- **Tenants → (tenant) → Email configuration tab.** This is the organization's sender. The choices are **Platform default**, **SMTP** or **Amazon SES**.

The frontend mock is the reference behaviour:
- `src/mocks/handlers/emailSettingsHandlers.js` (the endpoints)
- `src/features/emailSettings/emailSettingsService.js` (how the frontend calls them)
- `src/validations/emailSettingsValidation.js` (the form rules)

Where this brief and the mock differ, **this brief wins**.

---

## 1. Conventions: same as the rest of the API

| Topic | Rule |
|---|---|
| Base path | `/api/v1` |
| Success body | `{ "data": …, "message": "…" }` |
| Error body | `{ "error": { "code": "snake_case", "message": "…", "details": ["…"], "correlationId": "uuid" } }` |
| Validation | **400** `validation_failed`. `details` holds one string per problem, **starting with the dotted property path**, e.g. `"smtp.host must be a host name"`. The form puts each one on that field. |
| Unknown fields | 400, as today |
| Auth | Platform staff only (`isPlatformStaff`). Permissions are listed in section 3. |
| Sensitive writes | `PUT` needs re-authentication in the last 15 minutes. Otherwise return `403 reauthentication_required`; the frontend already shows the re-auth dialog and retries. |
| CSRF, cookies, payload encryption | Unchanged. The new routes sit behind the same middleware. |
| Audit | Every write records an audit event (section 6) |
| 5xx | The frontend **never shows** 5xx messages (it shows a generic error). Anything the user must read, such as a delivery failure, must be a 4xx. |

---

## 2. Data model

One table (or collection), e.g. `email_settings`:

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `organization_id` | uuid, null, **unique** | `null` = the platform row (at most one) |
| `source` | enum | Platform row: `env` \| `custom`. Organization row: `platform` \| `custom`. |
| `provider` | enum `smtp` \| `ses` | |
| `from_name` | varchar(80) | |
| `from_address` | varchar(254) | stored lower-case |
| `reply_to` | varchar(254) null | |
| `smtp_host` | varchar(253) null | lower-case |
| `smtp_port` | int null | |
| `smtp_secure` | bool | `true` = TLS from the start (465); `false` = STARTTLS (587) |
| `smtp_username` | varchar(254) null | |
| `smtp_password_enc` | text null | **encrypted** |
| `ses_region` | varchar(32) null | |
| `ses_access_key_id` | varchar(128) null | |
| `ses_secret_enc` | text null | **encrypted** |
| `updated_at`, `updated_by` | | `updated_by` = user id |

- **No platform row** means `source: env`. The server's existing `.env` mail settings are used and shown in the GET, with the same shape and secret masking.
- **Organizations without a row** behave as `source: platform`. A row is created on first save.
- **Switching to `platform` keeps the row's values.** When an organization switches to `source: platform`, keep its SMTP / SES values, so switching back to `custom` restores them.
- **Keep both provider blocks.** Saving SMTP must not clear the stored SES values, and the other way round.
- **Secrets:**
  - Encrypt at rest with AES-256-GCM, using a key from the environment or KMS (e.g. `EMAIL_SECRETS_KEY`). Not the DB key.
  - Never return them, never log them, never put them in audit `changes`.
  - The API only returns `…Set: true/false` and `…Hint`, which is the **last 4 characters**.

---

## 3. Endpoints

| Method | Path | Platform permission | Re-auth |
|---|---|---|---|
| GET | `/platform/email-settings` | `tenants.view` | no |
| PUT | `/platform/email-settings` | `tenants.edit` | **yes** |
| POST | `/platform/email-settings/test` | `tenants.edit` | no |
| GET | `/platform/organizations/:id/email-settings` | `tenants.view` | no |
| PUT | `/platform/organizations/:id/email-settings` | `tenants.edit` | **yes** |
| POST | `/platform/organizations/:id/email-settings/test` | `tenants.edit` | no |

- An unknown organization `:id` returns 404 `not_found`.
- A dedicated `email.view` / `email.edit` platform permission can come later. The frontend only changes a constant.

### 3.1 GET: the settings view (also the `PUT` response `data`)

```json
{
  "scope": "platform",
  "source": "env",
  "provider": "smtp",
  "fromName": "MediCare HMS",
  "fromAddress": "no-reply@medicare-hms.com",
  "replyTo": null,
  "smtp": {
    "host": "smtp.medicare-hms.com",
    "port": 587,
    "secure": false,
    "username": "mailer@medicare-hms.com",
    "passwordSet": true,
    "passwordHint": "k9Qe"
  },
  "ses": {
    "region": "us-east-1",
    "accessKeyId": null,
    "secretAccessKeySet": false,
    "secretAccessKeyHint": null
  },
  "updatedAt": "2026-11-26T10:00:00.000Z",
  "updatedBy": { "id": "…", "fullName": "Super Admin" },
  "customTenantCount": 3
}
```

- **Platform only:** `customTenantCount` is the number of organizations with `source = custom`.
- **Organization:** `scope` is `"tenant"`, and the view adds `organizationId` and `platformDefault`:

  ```json
  {
    "scope": "tenant",
    "organizationId": "…",
    "source": "platform",
    "provider": "smtp",
    "fromName": null,
    "fromAddress": null,
    "replyTo": null,
    "smtp": null,
    "ses": null,
    "updatedAt": null,
    "updatedBy": null,
    "platformDefault": {
      "provider": "smtp",
      "fromName": "MediCare HMS",
      "fromAddress": "no-reply@medicare-hms.com"
    }
  }
  ```

- **`smtp` / `ses` can be `null`** when nothing was ever stored for that provider.

### 3.2 PUT: save

Platform body, SMTP:

```json
{
  "provider": "smtp",
  "fromName": "MediCare HMS",
  "fromAddress": "no-reply@medicare-hms.com",
  "replyTo": null,
  "smtp": {
    "host": "smtp.office365.com",
    "port": 587,
    "secure": false,
    "username": "no-reply@medicare-hms.com",
    "password": "…"
  }
}
```

Organization body: the same fields plus `"source": "custom"`. To use the platform default, the body is only `{ "source": "platform" }`.

SES block, sent instead of `smtp` when `provider` is `ses`:

```json
{ "ses": { "region": "ap-south-1", "accessKeyId": "AKIA…", "secretAccessKey": "…" } }
```

**Secrets** (`smtp.password`, `ses.secretAccessKey`) have three cases:

| In the body | Meaning |
|---|---|
| property left out | keep the stored secret |
| `null` | remove the stored secret |
| a string | replace the stored secret |

**Rules** (failures are 400 `validation_failed`, with `details` starting with the path shown):

| Path | Rule | Detail text (suggested) |
|---|---|---|
| `source` | organization only: `platform` \| `custom` | `source must be one of: platform, custom` |
| `provider` | `smtp` \| `ses` | `provider must be one of: smtp, ses` |
| `fromName` | 1–80 characters | `fromName should not be empty` |
| `fromAddress` | e-mail address | `fromAddress must be an email` |
| `replyTo` | optional e-mail address | `replyTo must be an email` |
| `smtp.host` | host name (RFC 1123), ≤ 253 characters | `smtp.host must be a host name` |
| `smtp.port` | integer 1–65535 (see 7 for allowed ports) | `smtp.port must be an integer 1-65535` |
| `smtp.secure` | boolean | `smtp.secure must be a boolean` |
| `smtp.password` | required when `smtp.username` is set and no password is stored | `smtp.password should not be empty` |
| `ses.region` | a known SES region | `ses.region should not be empty` |
| `ses.accessKeyId` | `^[A-Z0-9]{16,128}$` | `ses.accessKeyId must be an AWS access key ID` |
| `ses.secretAccessKey` | both keys or neither; neither = the server's IAM role | `ses.secretAccessKey and ses.accessKeyId go together: set both, or neither for the IAM role` |

The first save of the platform row turns `source` from `env` into `custom`. The `.env` values are not changed.

### 3.3 POST `…/test`: send a test e-mail

Body:

```json
{ "to": "admin@example.com", "settings": { …same shape as the PUT body… } }
```

- **`settings` present:** test those unsaved values without saving them. Fill any left-out secrets from the stored ones. Validate them like a PUT; the details are prefixed `settings.`, e.g. `settings.smtp.host must be a host name`.
- **`settings` absent:** test the saved settings.
- **Organization on the platform default:** test with the platform's settings.
- **Synchronous**, with timeouts of about 10 s to connect and 20 s in total.
- **Subject:** "Test e-mail from MediCare HMS". The body says which provider and sender were used.
- **200** `data`:

  ```json
  {
    "delivered": true,
    "to": "admin@example.com",
    "provider": "smtp",
    "from": "MediCare HMS <no-reply@medicare-hms.com>",
    "messageId": "<…>",
    "durationMs": 412
  }
  ```

  For SMTP, "delivered" means the server accepted the message (2xx after DATA). For SES, it means `SendEmail` returned a MessageId.
- **Failure:** **422** `email_delivery_failed`, with the provider's reason in `message`. Do not use 502 or 500: the frontend hides 5xx messages. Examples:
  - `Could not connect to smtp.x.com:587 (ECONNREFUSED)`
  - `535 5.7.8 Username and Password not accepted`
  - `TLS handshake failed on smtp.x.com:587 - port 587 uses STARTTLS; turn SSL/TLS off or use port 465`
  - `Email address is not verified: no-reply@x.com (SES MessageRejected)`
- **Sanitize the reason.** Never echo the password, keys or full SMTP transcripts.
- **Rate limit:** e.g. 5 per minute per user, returning `429 rate_limited`.

---

## 4. Sending: one mail service for the whole API

Add (or extend) a mail service so that **every** e-mail goes through one function:

```
sendMail({ organizationId | null, to, subject, html, text, replyTo? })
```

1. **Resolve the sender.**
   - With an `organizationId`, use the organization's row if it has `source = custom`. Otherwise use the platform settings.
   - Without one, use the platform settings.
   - The platform settings are the platform row if `source = custom`, else `.env`.
2. **Build the transport.**
   - **SMTP:** e.g. nodemailer with `host`, `port`, `secure`, `auth` (only when a username is set), and `requireTLS` when `secure = false`.
   - **SES:** AWS SDK v3 `SESv2Client.SendEmail` in `region`. Use the access keys if both are set; otherwise use the default credential chain (IAM role).
3. **Cache transports** per settings row. Invalidate the cache when the settings are saved.
4. **Send asynchronously** for application e-mail: queue / outbox, about 3 retries with backoff.
   - A failed e-mail must **not** fail the request that triggered it. For example, the member is still created.
   - Log the outcome without secrets.
   - Only the test endpoint is synchronous.

---

## 5. Which e-mail uses which settings

| Trigger | Recipient | Settings | Content |
|---|---|---|---|
| `POST /platform/organizations` (tenant created) | the owner | **Platform** | Welcome to {organization}; workspace link `https://<app>/<code>`; how first sign-in works (see question 1) |
| Platform staff created (`POST /platform/staff`) | the staff member | **Platform** | Invitation to the platform console |
| Platform staff password reset | staff | **Platform** | Reset link |
| `POST /members` (organization user created) | the new user | **Organization**, else platform | Invitation to {organization}; workspace link; role; first sign-in steps |
| Member `temporary-password` / `mfa/reset` | member | **Organization**, else platform | What changed and what to do next |
| Organization password reset, appointment reminders, notifications, scheduled reports | member / patient | **Organization**, else platform | (existing or future templates) |

- **From and reply-to:** use the settings' `fromName <fromAddress>`, and `replyTo` when set.
- **Same templates for every organization.** Only the sender changes. The organization's name appears in the template body.
- **Optional:** add `"invitationEmail": { "status": "queued" }` to the create responses. The frontend doesn't read it yet, but it will be able to say "Invitation sent".

---

## 6. Audit

| Event | When | `changes` |
|---|---|---|
| `email_settings.update` | PUT (platform: `organizationId: null`) | Changed non-secret fields as before → after. For secrets, only `"smtp.password": "replaced" \| "removed"` |
| `email_settings.test` | POST test | `to`, `provider`, `delivered`, failure `code`. No secrets. |
| `email.sent` / `email.failed` (optional) | each application e-mail | template, recipient, organization, provider message id / reason |

---

## 7. Security

- **SSRF.** The SMTP host is user input, and the test endpoint makes the server connect to it.
  - Resolve the host and **refuse private, loopback, link-local and metadata addresses**: 10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, ::1, fc00::/7.
  - Return 400 `smtp.host must be a public host`.
  - Allow ports **25, 465, 587, 2525** only. Anything else is 400 `smtp.port must be one of 25, 465, 587, 2525`.
- **Secrets** are encrypted at rest, write-only in the API, and never in logs, audit or error messages.
- **Only platform staff** can read or change these settings. Organization users have no access to these endpoints.
- **SES.** The `fromAddress` (or its domain) must be verified in SES. Otherwise the provider returns a `MessageRejected` error; return it as a 422 on test.

---

## 8. Acceptance checklist

- [ ] With no platform row, `GET /platform/email-settings` returns `source: "env"`, the `.env` values, and `passwordSet` / `passwordHint`, never the password.
- [ ] A PUT without `smtp.password` keeps the stored password (`passwordHint` unchanged). `"password": null` removes it. A string replaces it.
- [ ] A platform PUT turns `source` into `custom`, and the response's `updatedBy` is the caller.
- [ ] A PUT without re-auth in the last 15 minutes returns `403 reauthentication_required`. After re-auth it returns 200.
- [ ] An organization with no row: GET returns `source: "platform"` plus `platformDefault`.
- [ ] An organization saves SMTP (`source: custom`), then `{ "source": "platform" }`, then `source: custom` again: the earlier SMTP values are back.
- [ ] Invalid bodies return 400, with `details` starting with the dotted path (`smtp.host …`, `fromAddress …`).
- [ ] `ses.accessKeyId` without a secret, or the other way round, returns 400. Both empty is valid (IAM role).
- [ ] `POST …/test`:
  - a reachable server returns 200 with a `messageId`
  - a wrong password returns 422 `email_delivery_failed` with the 535 reason
  - host `localhost` or `10.0.0.5` returns 400
- [ ] `POST …/test` with an unsaved `settings` body tests it without saving it (GET unchanged).
- [ ] Creating organization *Zydus*, with Zydus on SMTP `no-reply@zydus.com`:
  - the owner's invitation comes from the **platform** sender
  - a member created in Zydus gets an invitation **from `no-reply@zydus.com`**
- [ ] A member created in an organization on the platform default gets the invitation from the platform sender.
- [ ] An SMTP outage does not fail `POST /members` (the e-mail is retried or logged as failed).
- [ ] Each PUT and test writes an audit event with no secret values.
- [ ] A user without `tenants.edit` gets 403 on PUT and test. Without `tenants.view`, GET returns 403.

---

## 9. What the frontend does once this ships

The frontend drops the mock for these routes. It already calls these paths with these shapes, so nothing else changes. If you rename anything, tell the frontend team, and they will update `emailSettingsService.js`.

## 10. Open questions for the backend / product team

1. **The invitation e-mail and the temporary password.** Today the platform admin shares the temporary password "through a secure channel". Options:
   - (a) The e-mail carries the workspace link only, and the password is still shared separately.
   - (b) **Recommended:** the e-mail carries a one-time "set your password" link (valid 7 days, like the temporary password), and no password is sent.
   - (c) The e-mail includes the temporary password. Not recommended.
2. **Should organization admins see their own e-mail settings?** For example, a read-only `GET /organization/email-settings` in the workspace. The current design is platform-only.
3. **Resend.** The design mock-up also showed Resend as a provider. Is it wanted later? It would be `provider: "resend"` with an `apiKey` secret.
