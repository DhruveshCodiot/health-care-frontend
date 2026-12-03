/** Roles and staff are either active or inactive. */
export const STATUS = Object.freeze({ ACTIVE: 'active', INACTIVE: 'inactive' });

export const STATUS_OPTIONS = Object.freeze([
  { value: STATUS.ACTIVE, label: 'Active' },
  { value: STATUS.INACTIVE, label: 'Inactive' },
]);
