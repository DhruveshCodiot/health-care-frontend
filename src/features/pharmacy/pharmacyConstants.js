import { MESSAGES } from '@/constants/messages';
import { STOCK_STATUS, STATUS_META, toStatusOptions } from '@/constants/status';

export const MEDICINE_CATEGORIES = Object.freeze([
  'Analgesic',
  'Anesthetic',
  'Antibiotic',
  'Antidiabetic',
  'Antihistamine',
  'Cardiovascular',
  'Dermatology',
  'Gastrointestinal',
  'IV Fluid',
  'Neurology',
  'Ophthalmic',
  'Respiratory',
  'Vitamin & Supplement',
]);

export const MEDICINE_FORMS = Object.freeze([
  'Tablet',
  'Capsule',
  'Syrup',
  'Injection',
  'Inhaler',
  'Ointment',
  'Drops',
]);

export const MEDICINE_CATEGORY_OPTIONS = Object.freeze(
  MEDICINE_CATEGORIES.map((value) => ({ value, label: value })),
);
export const MEDICINE_FORM_OPTIONS = Object.freeze(
  MEDICINE_FORMS.map((value) => ({ value, label: value })),
);
export const STOCK_STATUS_OPTIONS = Object.freeze(toStatusOptions(STOCK_STATUS));

export const PRESCRIPTION_STATUS = Object.freeze({
  PENDING: 'pending',
  DISPENSED: 'dispensed',
  CANCELLED: 'cancelled',
});

export const PRESCRIPTION_STATUS_META = Object.freeze({
  [PRESCRIPTION_STATUS.PENDING]: STATUS_META.pending,
  [PRESCRIPTION_STATUS.DISPENSED]: { label: 'Dispensed', variant: 'success' },
  [PRESCRIPTION_STATUS.CANCELLED]: STATUS_META.cancelled,
});

export const PRESCRIPTION_STATUS_OPTIONS = Object.freeze(
  Object.values(PRESCRIPTION_STATUS).map((value) => ({
    value,
    label: PRESCRIPTION_STATUS_META[value].label,
  })),
);

/** Server-side inventory views (`?view=`). */
export const INVENTORY_VIEW = Object.freeze({
  ALL: '',
  LOW_STOCK: 'low_stock',
  EXPIRED: 'expired',
  EXPIRING_SOON: 'expiring_soon',
});

export const PHARMACY_TABS = Object.freeze({
  INVENTORY: 'inventory',
  PRESCRIPTIONS: 'prescriptions',
  SUPPLIERS: 'suppliers',
  LOW_STOCK: 'low_stock',
  EXPIRED: 'expired',
});

/** Healthy stock is shown relative to this multiple of the reorder level. */
export const STOCK_TARGET_MULTIPLIER = 4;

export const MEDICINE_ENTITY = 'Medicine';

export const PHARMACY_MESSAGES = Object.freeze({
  RESTOCKED: 'Medicine restocked successfully',
  DISPENSED: 'Prescription dispensed successfully',
  DISPENSE_FAILED: 'Unable to dispense prescription',
  DELETE_FAILED: 'Unable to delete medicine',
  LOAD_FAILED: MESSAGES.LOAD_FAILED('pharmacy inventory'),
  SUPPLIERS_FAILED: 'Unable to load suppliers',
});
