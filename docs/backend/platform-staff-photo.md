# Backend brief: photo for platform staff

Written for the backend / API team (and any AI coding assistant they use). Paste this whole file as the task description.

---

## Your task

The platform console's **Platform staff** screen now has a **Photo** field in Add staff member / Edit staff member, and shows the photo in the staff list. It works the same way as organization users (`POST /members`, `PATCH /members/{id}/access`), which already support photos. Make the platform staff endpoints support it too, reusing the same file module. Don't build a new upload endpoint.

Checked against Swagger on 2026-11-26:
- `CreatePlatformStaffDto` and `UpdatePlatformStaffDto` have no `imageId`, and `PlatformStaffView` has no `imageId` / `imageUrl`. Because unknown fields are rejected, saving a staff member **with a photo** currently returns 400. Saving without a photo still works, because the frontend leaves `imageId` out when the photo didn't change.
- `POST /files` says "**Access:** any staff member of the selected organization". Platform staff have no selected organization, so the upload itself may be refused for them.

Frontend reference:
- `src/features/platform/platformHooks.js` (`useStaffList` submit: upload, then save)
- `src/features/platform/platformHelpers.js` (`toStaffPayload`)
- `src/mocks/handlers/platformHandlers.js` (the mock's staff behaviour)

## 1. `POST /files`: allow platform staff

- Platform staff (`isPlatformStaff`), with no organization selected, can upload to the **`user-avatars`** folder. The rules are unchanged: PNG, JPEG or WebP, up to 512 KB, public.
- Other folders can stay organization-only for now.
- Store the file with no organization (or under the platform's own organization if that's how platform staff are modelled).
- `GET /files/public/{id}` keeps working without sign-in.

## 2. Platform staff endpoints: `imageId`

| Endpoint | Change |
|---|---|
| `POST /platform/staff` (`CreatePlatformStaffDto`) | optional `imageId: string` |
| `PATCH /platform/staff/{membershipId}` (`UpdatePlatformStaffDto`) | optional `imageId: string \| null`. Left out = unchanged, `null` = remove the photo, a string = new photo. |
| `PlatformStaffView` (every staff response, including the list) | `imageId: string \| null` and `imageUrl: string \| null` (`/api/v1/files/public/{id}`) |

Validation (400 `validation_failed`, `details` starting with the path):
- `imageId must be a file id`: the file doesn't exist.
- `imageId must be an image in user-avatars`: the file is in another folder, or isn't an image.

Other rules:
- The same permissions as the rest of the body: `staff.create` for create, `staff.edit` for edit.
- Changing or removing a photo needs re-authentication like other staff edits, if those already require it.
- Audit: record `imageId` old → new in the existing staff update event.

## 3. The staff member's own photo

Platform staff can also change their own photo in **Settings → My Profile**, which calls `PATCH /auth/profile { imageId }`. Its description says "The photo belongs to your membership in the selected organization". Please make sure it also works for platform staff (no selected organization), and that the photo set there is the same one `PlatformStaffView` returns. There should be one photo per platform staff member, whichever screen changed it.

## 4. Acceptance checklist

- [ ] A platform super admin uploads a PNG to `user-avatars` → 201 with `id` and a public `link`.
- [ ] `POST /platform/staff` with that `imageId` → 201. The response and `GET /platform/staff` show `imageId` and `imageUrl`.
- [ ] `PATCH` without `imageId` → the photo is unchanged. `"imageId": null` → removed. A new id → replaced.
- [ ] An unknown id, or a file from `documents`, → 400 with the details above.
- [ ] A staff member without `staff.edit` → 403.
- [ ] A photo set through `PATCH /auth/profile` by a platform staff member shows up in `PlatformStaffView`, and the other way round.
