/** Clinics are active or inactive; users are active or suspended (shown as Inactive). */
export const STATUS = Object.freeze({ ACTIVE: 'active', INACTIVE: 'inactive' });

export const STATUS_OPTIONS = Object.freeze([
  { value: STATUS.ACTIVE, label: 'Active' },
  { value: STATUS.INACTIVE, label: 'Inactive' },
]);

/** Clinical credential recorded with a user (the API's `credentialType`). */
export const CREDENTIAL_OPTIONS = Object.freeze([
  { value: 'none', label: 'None (non-clinical)' },
  { value: 'PT', label: 'PT - Physical Therapist' },
  { value: 'PTA', label: 'PTA - Physical Therapist Assistant' },
  { value: 'MA', label: 'MA - Medical Assistant' },
]);

/** Badge colour per default role code. */
export const ROLE_VARIANT = Object.freeze({
  owner: 'primary',
  clinic_manager: 'purple',
  doctor: 'info',
});
