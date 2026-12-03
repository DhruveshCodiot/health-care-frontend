/**
 * Care templates: what an evaluation starts from when a patient's complaint matches
 * (body region + diagnosis family + flags). The clinic authors them; payer rules are separate.
 */

export const TEMPLATE_STATUS = Object.freeze({
  DRAFT: 'draft',
  ACTIVE: 'active',
  ARCHIVED: 'archived',
});

export const TEMPLATE_STATUS_META = Object.freeze({
  draft: { label: 'Draft', variant: 'warning' },
  active: { label: 'Active', variant: 'success' },
  archived: { label: 'Archived', variant: 'neutral' },
});

export const TEMPLATE_STATUS_OPTIONS = Object.freeze([
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
]);

export const ANY = 'any';

/** How long the complaint has been present (API values). */
export const CHRONICITY_OPTIONS = Object.freeze([
  { value: 'any', label: 'Any', short: '' },
  { value: 'acute', label: 'Acute · under 6 weeks', short: '< 6 wk' },
  { value: 'subacute', label: 'Sub-acute · over 6 weeks', short: '> 6 wk' },
  {
    value: 'chronic',
    label: 'Chronic · over 12 weeks or recurrent',
    short: '> 12 wk or recurrent',
  },
  { value: 'recent_onset', label: 'Recent onset · under 6 months', short: 'onset < 6 mo' },
]);

/** Surgical flag on the episode (API values). */
export const SURGICAL_OPTIONS = Object.freeze([
  { value: 'any', label: 'Either', short: '' },
  { value: 'yes', label: 'Yes · post-operative', short: 'surgical' },
  { value: 'no', label: 'No · conservative', short: 'non-surgical' },
]);

/** Version bump when an active template is published again. */
export const VERSION_BUMPS = Object.freeze({ MINOR: 'minor', MAJOR: 'major' });

/**
 * Procedure codes a template can start from. The template only names them - payer rule packs
 * price and police them.
 */
export const CPT_CATALOGUE = Object.freeze([
  { code: '97110', name: 'Therapeutic exercise', timed: true },
  { code: '97112', name: 'Neuromuscular re-education', timed: true },
  { code: '97116', name: 'Gait training', timed: true },
  { code: '97140', name: 'Manual therapy', timed: true },
  { code: '97530', name: 'Therapeutic activities', timed: true },
  { code: '97535', name: 'Self-care / home management training', timed: true },
  { code: '97542', name: 'Wheelchair management', timed: true },
  { code: '97750', name: 'Physical performance test', timed: true },
  { code: '97035', name: 'Ultrasound', timed: true },
  { code: '97014', name: 'Electrical stimulation, unattended', timed: false },
  { code: '97010', name: 'Hot or cold packs', timed: false },
]);

export const cptName = (code) => CPT_CATALOGUE.find((item) => item.code === code)?.name ?? '';

/** Suggestions for the "when it is used" note next to a code. */
export const CODE_USAGE_SUGGESTIONS = Object.freeze([
  'core, every phase',
  'phases I–II',
  'phases I–III',
  'phase II onward',
  'phase III onward',
  'as needed',
]);

/** Suggestions for measure units and outcome measures (free text is allowed). */
export const UNIT_SUGGESTIONS = Object.freeze(['°', '%', 'reps', 'cm', 'sec', '/10', 'm/s', 'kg']);

export const OUTCOME_MEASURES = Object.freeze([
  { name: 'LEFS', maxScore: 80 },
  { name: 'VISA-A', maxScore: 100 },
  { name: 'ODI', maxScore: 100 },
  { name: 'NDI', maxScore: 50 },
  { name: 'QuickDASH', maxScore: 100 },
  { name: 'DHI', maxScore: 100 },
  { name: 'PSFS', maxScore: 10 },
  { name: 'FAAM', maxScore: 84 },
  { name: 'PROMIS PF', maxScore: 100 },
]);

/**
 * The regions most templates are written for, offered as quick picks next to the body map
 * (any region of the map can be tapped). Codes are the shared body-map codes.
 */
export const QUICK_REGIONS = Object.freeze([
  { code: 'head', label: 'Head' },
  { code: 'neck', label: 'Neck' },
  { code: 'upper_back', label: 'Mid back' },
  { code: 'lumbar', label: 'Low back' },
  { code: 'right_shoulder', label: 'Shoulder R' },
  { code: 'left_shoulder', label: 'Shoulder L' },
  { code: 'right_elbow', label: 'Elbow R' },
  { code: 'left_elbow', label: 'Elbow L' },
  { code: 'right_wrist', label: 'Wrist R' },
  { code: 'left_wrist', label: 'Wrist L' },
  { code: 'right_hip', label: 'Hip R' },
  { code: 'left_hip', label: 'Hip L' },
  { code: 'right_knee', label: 'Knee R' },
  { code: 'left_knee', label: 'Knee L' },
  { code: 'right_ankle', label: 'Ankle R' },
  { code: 'left_ankle', label: 'Ankle L' },
]);

export const TEMPLATE_LIMITS = Object.freeze({
  REGIONS: 12,
  MEASURES: 8,
  PHASES: 8,
  DX_FAMILIES: 6,
});

/** Wizard steps and the form fields each one owns. */
export const WIZARD_STEPS = Object.freeze([
  {
    key: 'matcher',
    title: 'Name & matcher',
    caption: 'What it is, when it fires',
    next: 'Continue to measures',
    fields: ['name', 'code', 'dxFamilies', 'chronicity', 'surgical', 'regions'],
  },
  {
    key: 'measures',
    title: 'Objective set',
    caption: 'What gets measured',
    next: 'Continue to phases',
    fields: ['measures', 'outcome'],
  },
  {
    key: 'phases',
    title: 'Phases & gates',
    caption: 'How progress is judged',
    next: 'Continue to codes',
    fields: ['phases'],
  },
  {
    key: 'codes',
    title: 'Codes & cadence',
    caption: 'What care starts from',
    next: 'Review and publish',
    fields: ['codes', 'subjectivePrompts', 'hepStartingSet', 'progressNoteEvery'],
  },
  {
    key: 'review',
    title: 'Review & publish',
    caption: 'Version it',
    fields: ['bump', 'changeNote'],
  },
]);

export const TEMPLATE_ERROR_CODES = Object.freeze({
  CODE_TAKEN: 'template_code_taken',
  CONFLICT: 'template_conflict',
  NOT_DRAFT: 'template_not_draft',
});
