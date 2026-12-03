/**
 * Body regions for pain mapping. The `code` is the identifier shared by the UI, the API and
 * the database (`appointment_pain_areas.body_part_code`) - never rename an existing code.
 *
 * `views` lists the diagram views a region can be picked on. Codes are gender-neutral, so a
 * selection survives switching between the male and female figure.
 */

export const BODY_VIEWS = Object.freeze({ FRONT: 'front', BACK: 'back' });
export const BODY_GENDERS = Object.freeze({ MALE: 'male', FEMALE: 'female' });
export const BODY_SIDES = Object.freeze({
  LEFT: 'left',
  RIGHT: 'right',
  CENTER: 'center',
});

const { FRONT, BACK } = BODY_VIEWS;
const BOTH = [FRONT, BACK];

/** Paired regions: one entry produces `left_<key>` and `right_<key>`. */
const PAIRED = [
  { key: 'ear', name: 'Ear', group: 'head', views: BOTH },
  { key: 'shoulder', name: 'Shoulder', group: 'head', views: BOTH },
  { key: 'arm', name: 'Arm', group: 'upper', views: BOTH },
  { key: 'elbow', name: 'Elbow', group: 'upper', views: BOTH },
  { key: 'forearm', name: 'Forearm', group: 'upper', views: BOTH },
  { key: 'wrist', name: 'Wrist', group: 'upper', views: BOTH },
  { key: 'hand', name: 'Hand', group: 'upper', views: BOTH },
  { key: 'fingers', name: 'Fingers', group: 'upper', views: BOTH },
  { key: 'hip', name: 'Hip', group: 'lower', views: BOTH },
  { key: 'thigh', name: 'Thigh', group: 'lower', views: BOTH },
  { key: 'knee', name: 'Knee', group: 'lower', views: BOTH },
  { key: 'shin', name: 'Shin', group: 'lower', views: [FRONT] },
  { key: 'calf', name: 'Calf', group: 'lower', views: [BACK] },
  { key: 'ankle', name: 'Ankle', group: 'lower', views: BOTH },
  { key: 'foot', name: 'Foot', group: 'lower', views: BOTH },
  { key: 'toes', name: 'Toes', group: 'lower', views: [FRONT] },
];

/** Midline regions. */
const CENTRAL = [
  { code: 'head', name: 'Head', group: 'head', views: BOTH },
  { code: 'forehead', name: 'Forehead', group: 'head', views: [FRONT] },
  { code: 'face', name: 'Face', group: 'head', views: [FRONT] },
  { code: 'neck', name: 'Neck', group: 'head', views: BOTH },
  { code: 'chest', name: 'Chest', group: 'upper', views: [FRONT] },
  { code: 'abdomen', name: 'Abdomen', group: 'upper', views: [FRONT] },
  { code: 'pelvis', name: 'Pelvis', group: 'upper', views: [FRONT] },
  { code: 'upper_back', name: 'Upper Back', group: 'upper', views: [BACK] },
  { code: 'lower_back', name: 'Lower Back', group: 'upper', views: [BACK] },
  { code: 'lumbar', name: 'Lumbar', group: 'upper', views: [BACK] },
];

export const BODY_GROUPS = Object.freeze({
  head: 'Head and neck',
  upper: 'Upper body',
  lower: 'Lower body',
});

const SIDE_LABEL = { left: 'Left', right: 'Right' };

/** Every region, keyed by code. */
export const BODY_PARTS = Object.freeze(
  Object.fromEntries(
    [
      ...CENTRAL.map((part) => ({ ...part, side: BODY_SIDES.CENTER })),
      ...PAIRED.flatMap(({ key, ...part }) =>
        [BODY_SIDES.LEFT, BODY_SIDES.RIGHT].map((side) => ({
          ...part,
          code: `${side}_${key}`,
          side,
        })),
      ),
    ].map((part) => [part.code, Object.freeze(part)]),
  ),
);

export const BODY_PART_CODES = Object.freeze(Object.keys(BODY_PARTS));

export const isBodyPartCode = (code) => Object.hasOwn(BODY_PARTS, code);

/** "Knee - Right", "Lumbar" */
export const formatBodyPart = (code) => {
  const part = BODY_PARTS[code];
  if (!part) return code;
  return part.side === BODY_SIDES.CENTER ? part.name : `${part.name} - ${SIDE_LABEL[part.side]}`;
};

/** Whether the region can be picked on the given diagram view. */
export const isAvailableInView = (code, view) => Boolean(BODY_PARTS[code]?.views.includes(view));

/**
 * A selection as stored on the appointment:
 * `{ code, name, view, side }` (the API keeps `name`/`side` for reporting).
 */
export const toPainArea = ({ code, view }) => ({
  code,
  name: formatBodyPart(code),
  view,
  side: BODY_PARTS[code]?.side ?? BODY_SIDES.CENTER,
});

/** Head-to-toe order (config order) for stable chip / report listings. */
const ORDER = new Map(BODY_PART_CODES.map((code, index) => [code, index]));
const ANATOMICAL_ORDER = [
  'head',
  'forehead',
  'face',
  'ear',
  'neck',
  'shoulder',
  'chest',
  'upper_back',
  'arm',
  'elbow',
  'abdomen',
  'lower_back',
  'forearm',
  'lumbar',
  'wrist',
  'hand',
  'fingers',
  'pelvis',
  'hip',
  'thigh',
  'knee',
  'shin',
  'calf',
  'ankle',
  'foot',
  'toes',
];
const rank = (code) => {
  const base = code.replace(/^(left|right)_/, '');
  const position = ANATOMICAL_ORDER.indexOf(base);
  return (position === -1 ? 99 : position) * 2 + (code.startsWith('left_') ? 1 : 0);
};

export const sortPainAreas = (areas = []) =>
  [...areas].sort((a, b) => rank(a.code) - rank(b.code) || ORDER.get(a.code) - ORDER.get(b.code));

/** Severity / duration / type choices for the pain details fields (values are API values). */
export const PAIN_SEVERITY_OPTIONS = Object.freeze([
  { value: 'mild', label: 'Mild' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'severe', label: 'Severe' },
]);

export const PAIN_DURATION_OPTIONS = Object.freeze([
  { value: 'under_1_day', label: 'Less than a day' },
  { value: '1_3_days', label: '1–3 days' },
  { value: '4_7_days', label: '4–7 days' },
  { value: '1_4_weeks', label: '1–4 weeks' },
  { value: '1_3_months', label: '1–3 months' },
  { value: 'over_3_months', label: 'More than 3 months' },
]);

export const PAIN_TYPE_OPTIONS = Object.freeze([
  { value: 'sharp', label: 'Sharp' },
  { value: 'dull', label: 'Dull / aching' },
  { value: 'burning', label: 'Burning' },
  { value: 'throbbing', label: 'Throbbing' },
  { value: 'stabbing', label: 'Stabbing' },
  { value: 'shooting', label: 'Shooting / radiating' },
  { value: 'tingling', label: 'Tingling / numbness' },
  { value: 'stiffness', label: 'Stiffness' },
  { value: 'cramping', label: 'Cramping' },
]);

export const optionLabel = (options, value) =>
  options.find((option) => option.value === value)?.label ?? '';

export const MAX_PAIN_AREAS = 30;
