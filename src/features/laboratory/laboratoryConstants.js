import { ArrowDown, ArrowUp, Check, TriangleAlert } from 'lucide-react';
import { MESSAGES } from '@/constants/messages';
import { LAB_STATUS, STATUS_META, toStatusOptions } from '@/constants/status';

export const LAB_PRIORITY = Object.freeze({
  ROUTINE: 'routine',
  URGENT: 'urgent',
  STAT: 'stat',
});

export const LAB_PRIORITY_META = Object.freeze({
  [LAB_PRIORITY.ROUTINE]: { label: 'Routine', variant: 'neutral' },
  [LAB_PRIORITY.URGENT]: { label: 'Urgent', variant: 'warning' },
  [LAB_PRIORITY.STAT]: { label: 'STAT', variant: 'danger' },
});

export const LAB_PRIORITY_OPTIONS = Object.freeze(
  Object.values(LAB_PRIORITY).map((value) => ({ value, label: LAB_PRIORITY_META[value].label })),
);

export const LAB_STATUS_OPTIONS = Object.freeze(toStatusOptions(LAB_STATUS));

/** Statuses that carry results. */
export const RESULTED_STATUSES = Object.freeze([LAB_STATUS.COMPLETED, LAB_STATUS.CRITICAL]);
/** Statuses that still accept work (processing, results, cancellation). */
export const OPEN_STATUSES = Object.freeze([LAB_STATUS.PENDING, LAB_STATUS.PROCESSING]);

export const RESULTED_STATUS_OPTIONS = Object.freeze(
  RESULTED_STATUSES.map((value) => ({ value, label: STATUS_META[value].label })),
);

export const RESULT_FLAG = Object.freeze({
  NORMAL: 'normal',
  LOW: 'low',
  HIGH: 'high',
  CRITICAL: 'critical',
});

/** Flags always render icon + text so abnormal values are never colour-only. */
export const RESULT_FLAG_META = Object.freeze({
  [RESULT_FLAG.NORMAL]: { label: 'Normal', variant: 'success', icon: Check },
  [RESULT_FLAG.LOW]: { label: 'Low', variant: 'warning', icon: ArrowDown },
  [RESULT_FLAG.HIGH]: { label: 'High', variant: 'warning', icon: ArrowUp },
  [RESULT_FLAG.CRITICAL]: { label: 'Critical', variant: 'danger', icon: TriangleAlert },
});

export const LAB_TABS = Object.freeze({
  ORDERS: 'orders',
  TESTS: 'tests',
  RESULTS: 'results',
  REPORTS: 'reports',
});

export const LAB_ORDER_ENTITY = 'Lab order';

export const LAB_MESSAGES = Object.freeze({
  ORDER_CREATED: MESSAGES.CREATED(LAB_ORDER_ENTITY),
  PROCESSING: 'Sample received - order is processing',
  RESULT_SAVED: 'Lab result recorded successfully',
  CRITICAL_RESULT: 'Critical result recorded - notify the requesting clinician',
  CANCELLED: 'Lab order cancelled',
  ACTION_FAILED: 'Unable to update lab order',
  LOOKUPS_FAILED: 'Unable to load patients, doctors and tests',
  ORDER_FAILED: 'Unable to load the order',
  LOAD_FAILED: MESSAGES.LOAD_FAILED('lab orders'),
});
