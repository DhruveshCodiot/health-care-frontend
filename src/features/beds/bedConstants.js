import { Bookmark, CircleCheck, Sparkles, User, Wrench } from 'lucide-react';
import { BED_STATUS, STATUS_META } from '@/constants/status';
import { MESSAGES } from '@/constants/messages';

/** Display order for legends, filters and stat breakdowns. */
export const BED_STATUS_ORDER = Object.freeze([
  BED_STATUS.AVAILABLE,
  BED_STATUS.OCCUPIED,
  BED_STATUS.RESERVED,
  BED_STATUS.CLEANING,
  BED_STATUS.MAINTENANCE,
]);

export const BED_STATUS_OPTIONS = Object.freeze(
  BED_STATUS_ORDER.map((value) => ({ value, label: STATUS_META[value].label })),
);

/** Every status has an icon so the bed map never relies on colour alone. */
export const BED_STATUS_ICON = Object.freeze({
  [BED_STATUS.AVAILABLE]: CircleCheck,
  [BED_STATUS.OCCUPIED]: User,
  [BED_STATUS.RESERVED]: Bookmark,
  [BED_STATUS.CLEANING]: Sparkles,
  [BED_STATUS.MAINTENANCE]: Wrench,
});

export const BED_TYPE = Object.freeze({
  GENERAL: 'General',
  SEMI_PRIVATE: 'Semi-private',
  PRIVATE: 'Private',
  ICU: 'ICU',
});

export const BED_TYPE_OPTIONS = Object.freeze(
  Object.values(BED_TYPE).map((value) => ({ value, label: value })),
);

/**
 * Operational transitions offered in the bed panel (mirrors the API rules).
 * Occupancy itself changes only through admission, discharge and transfer.
 */
export const BED_STATUS_ACTIONS = Object.freeze({
  [BED_STATUS.AVAILABLE]: [
    { status: BED_STATUS.RESERVED, label: 'Reserve bed', icon: Bookmark },
    { status: BED_STATUS.CLEANING, label: 'Send for cleaning', icon: Sparkles },
    { status: BED_STATUS.MAINTENANCE, label: 'Mark for maintenance', icon: Wrench },
  ],
  [BED_STATUS.RESERVED]: [
    { status: BED_STATUS.AVAILABLE, label: 'Release reservation', icon: CircleCheck },
    { status: BED_STATUS.MAINTENANCE, label: 'Mark for maintenance', icon: Wrench },
  ],
  [BED_STATUS.CLEANING]: [
    { status: BED_STATUS.AVAILABLE, label: 'Mark as cleaned', icon: CircleCheck },
    { status: BED_STATUS.MAINTENANCE, label: 'Mark for maintenance', icon: Wrench },
  ],
  [BED_STATUS.MAINTENANCE]: [
    { status: BED_STATUS.AVAILABLE, label: 'Return to service', icon: CircleCheck },
    { status: BED_STATUS.CLEANING, label: 'Send for cleaning', icon: Sparkles },
  ],
  [BED_STATUS.OCCUPIED]: [],
});

/** Statuses that can receive a new patient. */
export const ASSIGNABLE_BED_STATUSES = Object.freeze([BED_STATUS.AVAILABLE, BED_STATUS.RESERVED]);

export const BED_MESSAGES = Object.freeze({
  STATUS_UPDATED: (bed, status) =>
    `Bed ${bed} marked as ${STATUS_META[status]?.label.toLowerCase() ?? status}`,
  ASSIGNED: 'Patient assigned to bed successfully',
  UPDATE_FAILED: 'Unable to update bed status',
  LOAD_FAILED: MESSAGES.LOAD_FAILED('beds'),
});
