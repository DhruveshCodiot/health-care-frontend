# Care templates API (contract for the backend)

The frontend's Templates module (Administration → Templates) runs on the mock API today
(`src/mocks/handlers/templateHandlers.js`). This is the contract it expects. Once these
endpoints exist, remove `templateHandlers` from `src/mocks/handlers/index.js`.

A care template is what an evaluation starts from when a patient's complaint matches:
body region + diagnosis family + flags. Templates belong to the organization in the session.

## Permissions

Two new organization permission keys, to be added to `GET /permissions`:

| Key                | Allows                                              |
| ------------------ | --------------------------------------------------- |
| `templates.read`   | list and open templates                             |
| `templates.manage` | create, edit, publish, archive / restore, delete    |

Until they exist, only organization admins / owners see the module.

## Template object

```json
{
  "id": "TPL-1001",
  "code": "tpl.knee.tka-postop",
  "name": "Knee — post-arthroplasty",
  "description": "Beats the conservative knee template on the surgical flag.",
  "status": "active",
  "version": "3.2",
  "matcher": {
    "regions": [{ "code": "right_knee", "view": "front" }, { "code": "left_knee", "view": "front" }],
    "dxFamilies": ["Z47.1", "M17"],
    "chronicity": "recent_onset",
    "surgical": "yes"
  },
  "measures": [{ "name": "Knee AROM flexion", "unit": "°" }],
  "outcome": { "name": "LEFS", "cadenceDays": 10, "maxScore": 80 },
  "phases": [{ "name": "Protection", "timeframe": "wk 0–2", "gate": "Effusion controlled" }],
  "codes": [{ "code": "97110", "usage": "core, every phase" }],
  "documentation": {
    "subjectivePrompts": "stairs, kneeling, swelling pattern",
    "hepStartingSet": "Quad sets · heel slides · SLR",
    "progressNoteEvery": 10
  },
  "owner": "A. Nwosu, PT",
  "patients": ["Margaret Chen", "Tom Whitfield"],
  "versions": [
    { "version": "3.2", "publishedAt": "2026-06-10T09:00:00.000Z", "publishedBy": "A. Nwosu, PT", "note": "…" }
  ],
  "updatedAt": "2026-06-10T09:00:00.000Z"
}
```

- `status`: `draft` | `active` | `archived`. `version` is `null` until the first publish.
- `matcher.regions[].code`: the body-map codes already used by appointment pain areas
  (`appointment_pain_areas.body_part_code`, e.g. `right_knee`, `lumbar`); `view` is `front` | `back`.
- `matcher.dxFamilies`: ICD-10 code prefixes (`M76.6` covers every code starting with it). Empty = any.
- `matcher.chronicity`: `any` | `acute` | `subacute` | `chronic` | `recent_onset`.
- `matcher.surgical`: `any` | `yes` | `no`.
- `codes[].code`: a CPT code from the catalogue in `src/features/templates/templateConstants.js`.
- `patients`: people on a running episode of this template (read-only).

## Endpoints

| Method | Path                         | Body                                   | Notes |
| ------ | ---------------------------- | -------------------------------------- | ----- |
| GET    | `/care-templates`            | –                                      | Optional `status`, `search`. Returns every template (full objects). |
| GET    | `/care-templates/{id}`       | –                                      | |
| POST   | `/care-templates`            | template fields + `status`             | `status: "draft"` saves a draft; `"active"` publishes v1.0. 201. |
| PUT    | `/care-templates/{id}`       | template fields + `status` (+ `bump`, `changeNote`) | `status: "active"` publishes the next version. |
| PATCH  | `/care-templates/{id}/status`| `{ "status": "archived" \| "active" }` | Published templates only. |
| DELETE | `/care-templates/{id}`       | –                                      | Drafts only. |

Writable fields: `name`, `code`, `description`, `status`, `matcher`, `measures`, `outcome`,
`phases`, `codes`, `documentation`, and on a publish of an already published template `bump`
(`minor` | `major`) and `changeNote`.

## Rules

- A draft needs `name` (≤ 120) and `code` (`tpl.<region>.<name>`, lower case, unique per organization).
- Publishing also needs: at least one region, one measure, one phase (each with `name` and `gate`),
  one code, and `documentation.progressNoteEvery` between 1 and 30.
- Versions: first publish = `1.0`; `bump: "minor"` → `3.2` → `3.3`; `"major"` → `4.0`. Each publish
  adds a row to `versions`. Running episodes keep the version they started on.
- Once published, `code` cannot change and the template cannot go back to `draft`.
- Specificity (most specific match wins): diagnosis family +2, surgical flag set +2, chronicity set +1.
  Publishing (or restoring) is refused when another **active** template could match the same patient
  (shared region, overlapping dx families, compatible flags) with the **same** specificity.

## Errors

Standard envelope `{ "error": { "code", "message", "details" } }`.

| Status | Code                    | When |
| ------ | ----------------------- | ---- |
| 400    | `validation_failed`     | `details` start with the field path, e.g. `matcher.regions must contain at least 1 region` |
| 404    | `template_not_found`    | |
| 409    | `template_code_taken`   | another template uses this `code` |
| 409    | `template_conflict`     | publish / restore would tie with another active template |
| 409    | `template_not_draft`    | deleting a published template |
