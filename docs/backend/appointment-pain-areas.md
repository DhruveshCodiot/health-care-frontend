# Appointment pain mapping: API contract

Written for the backend / API team. The frontend already sends and reads these fields. The mock API in `src/mocks/handlers/appointmentHandlers.js` implements the same rules and can be used as the reference behaviour.

- Migration: [`migrations/20261123_appointment_pain_areas.sql`](migrations/20261123_appointment_pain_areas.sql) (PostgreSQL).
- Body part codes: `src/components/appointment/BodyPainSelector/bodyParts.config.js`. The migration's `body_parts` seed was generated from this file, so the two match.

## Endpoints

No new endpoints. The existing ones carry the new fields:

| Method | Path | Pain fields |
|---|---|---|
| `POST` | `/api/v1/appointments` | accepted in the body |
| `PUT` / `PATCH` | `/api/v1/appointments/:id` | accepted; `painAreas`, when present, **replaces** the stored set |
| `GET` | `/api/v1/appointments/:id` | returned |
| `GET` | `/api/v1/appointments`, `/appointments/calendar` | returned (may be omitted from list views if payload size matters) |

## Request body (new fields)

```json
{
  "patientId": "…",
  "doctorId": "…",
  "date": "2026-11-24T09:30:00.000Z",
  "duration": 30,
  "type": "Consultation",
  "reason": "Knee pain after a fall",
  "notes": "",

  "bodyGender": "female",
  "painAreas": [
    { "code": "right_knee", "view": "front", "name": "Knee - Right", "side": "right" },
    { "code": "lumbar", "view": "back", "name": "Lumbar", "side": "center" }
  ],
  "painDescription": "Aching after long walks, worse on stairs.",
  "painSeverity": "moderate",
  "painDuration": "1_4_weeks",
  "painType": "dull"
}
```

All pain fields are optional, because not every visit involves pain.

| Field | Type | Rule | Column |
|---|---|---|---|
| `bodyGender` | `"male" \| "female" \| null` | the figure used when marking areas; `null` when there are no areas | `appointments.body_gender` |
| `painAreas[].code` | string | must exist in `body_parts`; unique within the appointment | `appointment_pain_areas.body_part_code` |
| `painAreas[].view` | `"front" \| "back"` | the view the area was marked on | `appointment_pain_areas.body_view` |
| `painAreas[].name` / `.side` | string | **sent for convenience, ignored on input**: derive both from `body_parts` | `body_part_name`, `side` |
| `painAreas` | array | at most 30 items | (rows) |
| `painDescription` | string | ≤ 1000 characters, trimmed | `appointments.pain_description` |
| `painSeverity` | `"" \| "mild" \| "moderate" \| "severe"` | empty string = not given → store `NULL` | `appointments.pain_severity` |
| `painDuration` | `"" \| "under_1_day" \| "1_3_days" \| "4_7_days" \| "1_4_weeks" \| "1_3_months" \| "over_3_months"` | as above | `appointments.pain_duration` |
| `painType` | `"" \| "sharp" \| "dull" \| "burning" \| "throbbing" \| "stabbing" \| "shooting" \| "tingling" \| "stiffness" \| "cramping"` | as above | `appointments.pain_type` |

## Response

The same fields, with `painAreas` in head-to-toe order (`body_parts.sort_order`) and `name` / `side` taken from `body_parts`:

```json
"painAreas": [
  { "code": "lumbar", "name": "Lumbar", "view": "back", "side": "center" },
  { "code": "right_knee", "name": "Knee - Right", "view": "front", "side": "right" }
]
```

Empty optional fields come back as `""` (or `null` for `bodyGender`). The frontend treats both the same.

## Validation errors

Use the standard `422` validation envelope with `field` set to the property name. The form shows these messages on the matching step:

| Case | `field` | Example message |
|---|---|---|
| unknown code | `painAreas` | `Unknown body area: tail` |
| duplicate code | `painAreas` | `Each body area can only be selected once` |
| bad view | `painAreas` | `Body view must be front or back` |
| more than 30 | `painAreas` | `Select at most 30 body areas` |
| bad figure | `bodyGender` | `Body figure must be male or female` |
| bad enum | `painSeverity` / `painDuration` / `painType` | `Select a valid pain severity` |
| too long | `painDescription` | `Pain description is too long` |

## Saving (suggested)

In one transaction:

1. Upsert the appointment row, including the five pain columns.
2. If `painAreas` is present: `DELETE FROM appointment_pain_areas WHERE appointment_id = $1`, then insert the new rows. The `(appointment_id, body_part_code)` unique constraint guards against duplicates.
3. If there are no areas, store `body_gender = NULL`.

Pain areas cascade-delete with the appointment.

## Privacy

Pain location and symptoms are clinical data. Include them in the same access controls and audit logging as the rest of the appointment, and keep them out of logs and analytics events.
