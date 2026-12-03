# Backend brief: clinic addresses outside the US

Written for the backend / API team (and any AI coding assistant they use). Paste this whole file as the task description.

---

## Status (2026-11-27)

- **Shipped:** `state` and `postalCode` now depend on the country. The frontend follows it: US = state code + ZIP; elsewhere = state code (max 20) + postal code (max 16).
- **Shipped (later the same day):** phone numbers as `phoneCountryId` + number (clinic phone / fax, platform staff phone), returned as id + dial code + digits. The frontend uses it for clinic phones and platform staff phones; there is no fax field in the UI yet. Rule 3 below is replaced by that design.

## Phone numbers: questions and requests (2026-11-27)

1. **Indian landlines are refused.** India accepts only a 10-digit mobile starting 6-9, but a clinic's main number is often a landline: an STD code plus a number, e.g. Ahmedabad `079 2656 5656`, which is `7926565656` without the 0. Please accept 10 digits starting 1-9 (the leading 0 dropped) for India, or at least for clinic phones and fax. Staff could stay mobile-only. The frontend copies whatever rule you choose.
2. **Say which number failed.** `invalid_phone` has no field path, so when phone and fax are sent together the form can't tell which one is wrong. Please add `details`, e.g. `["profile.fax must be a 10-digit number for +1"]`, like `validation_failed` does.
3. **Left-out phone / fax on PATCH.** The frontend always sends the phone on a clinic edit (`null` when emptied) but never sends fax, because it has no fax field. Please confirm that a left-out `fax` (and `phone`) stays as stored and is not cleared, since the address is replaced as a whole.
4. **Clearing.** Clinics clear with `null`; staff with `null` or `""`. Please accept both on both endpoints so the rules match.
5. **Other +1 countries.** Countries such as Jamaica or Puerto Rico have a `phoneCode` like `"1-876"`. What does `phoneCountryCode` look like for them, and should the number then be 7 digits (after the area code) or 10? Today they fall under "4-14 digits".
6. **Existing data.** Please confirm that stored `+1XXXXXXXXXX` numbers come back as `phoneCountryId` 233 + 10 digits (the frontend still reads the old form, just in case).

## Time zone: please make it optional (request, 2026-11-27)

Product decision: **clinics don't keep a time zone in the app.** The clinic form has no time zone field, and every date and time is shown in the viewer's own browser time zone.

Please:

1. **Make `timezone` optional** on `POST /clinics`, on `POST /platform/organizations` (`clinic`) and on `POST /platform/organizations/{id}/clinics`. Until then, the frontend sends the creating browser's zone only because the API requires it; it turns that off with one switch (`API_REQUIRES_CLINIC_TIMEZONE`) once you ship.
2. **Send every point in time as an ISO-8601 instant with its offset**, e.g. `"2026-11-27T09:30:00Z"`. That covers appointment start/end, created/updated, last sign-in and similar fields. The browser converts these to the viewer's time zone. A date-time without `Z` or an offset can't be converted correctly.
3. **Opening hours and capacity.** `hours` ("08:00–18:00") and `GET /clinics/{id}/capacity` (which returns `timezone`) are local clock times, and they still need a zone to mean anything. If you stop storing one, please work it out on the server, for example from the clinic's `cityId` / `stateId` (the location data you imported has time zones per country and coordinates per city). Or tell us how hours should be read without one.

## Time zone: `Asia/Kolkata` is refused (bug, 2026-11-27)

`POST /clinics` with `"timezone": "Asia/Kolkata"` answers 400 `invalid_timezone` "Unknown time zone."

`Asia/Kolkata` is the current IANA name (Calcutta was renamed in 2008). Node's `Intl.supportedValuesOf('timeZone')` still lists only the old ICU names (`Asia/Calcutta`), so a check against that list refuses it, although Node itself accepts the name. Please validate by using the zone instead:

```ts
const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};
```

That accepts every IANA name and alias. The same problem affects `Asia/Ho_Chi_Minh`, `Asia/Kathmandu`, `Asia/Yangon`, `Europe/Kyiv`, `America/Nuuk`, `America/Argentina/Buenos_Aires`, `Atlantic/Faroe`, `Pacific/Chuuk`, `Pacific/Pohnpei` and `Pacific/Kanton`.

## Why

The clinic address now has `countryId` / `stateId` / `cityId` (thanks!). The frontend has followed suit:
- **Country** is a searchable list of every country from `GET /countries`.
- **State** is searched from `GET /countries/{countryCode}/states`.
- **City** is searched from `.../states/{stateCode}/cities`.
- **Time zone** can be any IANA zone.

But the rest of the address is still US-only (checked in Swagger on 2026-11-27):

| Field | Today | Effect |
|---|---|---|
| `profile.address.state` | enum of 56 US codes | a clinic in Gujarat (`"GJ"`) is rejected with 400 |
| `profile.address.postalCode` | `^\d{5}(-\d{4})?$` | `380015` (India) or `M5V 2T6` (Canada) is rejected |
| `profile.phone`, `profile.fax` | "US number; stored as +1XXXXXXXXXX" | a non-US clinic phone is rejected |

So today, picking any country but the United States fails on save. Please make these fields country-aware.

Where: `profile.address` and `profile.phone` / `fax` in:
- `POST /api/v1/clinics`
- `PATCH /api/v1/clinics/{clinicId}`
- `POST /api/v1/platform/organizations` (`clinic.profile`)
- `POST /api/v1/platform/organizations/{id}/clinics`

## Rules we'd like

1. **Country decides the rules.** It is `countryId` if set; without it, the United States, so existing clients keep working.
2. **US (countryId 233), unchanged:**
   - `state` is one of the 56 US codes.
   - `postalCode` matches `^\d{5}(-\d{4})?$`.
   - Phone and fax are US numbers.
3. **Any other country:**
   - **`state`:** the `code` of a state of that country, as `GET /countries/{countryCode}/states` returns it (e.g. `"GJ"`). When `stateId` is sent, `state` must be that state's code.
   - **`postalCode`:** 2–12 characters of letters, digits, spaces and hyphens: `^[A-Za-z0-9][A-Za-z0-9 -]{1,11}$`. (Per-country patterns can come later.)
   - **Phone / fax:** E.164 (`^\+[1-9]\d{6,14}$`). Store as sent. The country's `phoneCode` from `GET /countries` can be used as the default prefix.
4. **Errors:**
   - 400 `validation_failed`, with `details` starting with the path, e.g. `profile.address.state must be a state of IN`.
   - 400 `invalid_location` as today for ids that don't belong together.
5. **Time zone:** please confirm that any IANA zone is accepted, including current names such as `Asia/Kolkata` and `Europe/Kyiv`. The frontend sends the current names.

## What the frontend sends (example: India)

```json
{
  "name": "Zydus Ahmedabad",
  "timezone": "Asia/Kolkata",
  "profile": {
    "address": {
      "line1": "SG Highway",
      "city": "Ahmedabad",
      "state": "GJ",
      "postalCode": "380015",
      "countryId": 101,
      "stateId": 4030,
      "cityId": 57606
    },
    "phone": "+917926565656"
  }
}
```

Note: the frontend still checks the phone as a 10-digit US number for now. We'll switch it to international input once this ships, so tell us when it's live.

## Acceptance checklist

- [ ] A US clinic without `countryId` behaves exactly as today.
- [ ] India / `GJ` / `380015` / `+917926565656` → 201, and `GET` returns the same values and ids.
- [ ] India with `state: "TX"` → 400 (`profile.address.state must be a state of IN`).
- [ ] Canada / `ON` / `M5V 2T6` → 201.
- [ ] US with postal code `380015` → 400 (still the ZIP rule).
- [ ] `Asia/Kolkata` and `America/Argentina/Buenos_Aires` time zones → 201.
