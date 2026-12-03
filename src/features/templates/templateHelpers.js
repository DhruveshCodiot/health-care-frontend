import {
  BODY_PARTS,
  BODY_SIDES,
  BODY_VIEWS,
  isBodyPartCode,
  sortPainAreas,
} from '@/components/appointment/BodyPainSelector/bodyParts.config';
import {
  ANY,
  CHRONICITY_OPTIONS,
  SURGICAL_OPTIONS,
  TEMPLATE_STATUS,
  VERSION_BUMPS,
} from './templateConstants';

const trim = (value) => String(value ?? '').trim();
const shortOf = (options, value) => options.find((option) => option.value === value)?.short ?? '';

/* ------------------------------------------------------------------ regions */

/** 'right_knee' -> 'knee' */
export const regionBase = (code) => String(code).replace(/^(left|right)_/, '');

/** The view a region is stored with when it is picked outside the map (quick picks). */
export const defaultRegionView = (code) =>
  BODY_PARTS[code]?.views.includes(BODY_VIEWS.FRONT) ? BODY_VIEWS.FRONT : BODY_VIEWS.BACK;

/** Region codes of a matcher as a Set. */
export const regionCodes = (regions = []) => new Set(regions.map((region) => region.code));

/**
 * Regions in words, head to toe: both sides collapse to the name ("knee"), one side keeps it
 * ("ankle R").
 */
export const describeRegions = (regions = []) => {
  const groups = new Map();
  sortPainAreas(regions.filter((region) => isBodyPartCode(region.code))).forEach(({ code }) => {
    const part = BODY_PARTS[code];
    const key = regionBase(code);
    const entry = groups.get(key) ?? { name: part.name.toLowerCase(), sides: new Set() };
    entry.sides.add(part.side);
    groups.set(key, entry);
  });
  return [...groups.values()].flatMap(({ name, sides }) => {
    if (sides.has(BODY_SIDES.CENTER) || sides.size === 2) return [name];
    return [`${name} ${sides.has(BODY_SIDES.RIGHT) ? 'R' : 'L'}`];
  });
};

/* -------------------------------------------------------------- dx families */

const DX_FAMILY = /^[A-TV-Z]\d[0-9A-Z](\.[0-9A-Z]{1,4})?$/;

/** "m76.6–, Z47.1 or M17" -> ['M76.6', 'Z47.1', 'M17'] (order kept, duplicates dropped). */
export const parseDxFamilies = (text) => {
  const parts = trim(text)
    .toUpperCase()
    .split(/[\s,;]+|\bOR\b/)
    .map((part) => part.replace(/[–—-]+$/, '').replace(/\.$/, ''))
    .filter(Boolean);
  return [...new Set(parts)];
};

export const isDxFamily = (value) => DX_FAMILY.test(value);

/** ['M76.6', 'Z47.1'] -> 'M76.6– or Z47.1–' (a family covers every code that starts with it). */
export const formatDxFamilies = (families = []) =>
  families.map((family) => `${family}–`).join(' or ');

const dxKey = (family) => family.replace('.', '');
const dxOverlap = (a = [], b = []) =>
  a.length === 0 ||
  b.length === 0 ||
  a.some((x) => b.some((y) => dxKey(x).startsWith(dxKey(y)) || dxKey(y).startsWith(dxKey(x))));

/* ------------------------------------------------------------------ matcher */

/** "region ankle R or ankle L · M76.6– · > 6 wk · non-surgical" */
export const matcherText = (matcher = {}) => {
  const regions = describeRegions(matcher.regions);
  return [
    regions.length ? `region ${regions.join(' or ')}` : '',
    formatDxFamilies(matcher.dxFamilies),
    shortOf(CHRONICITY_OPTIONS, matcher.chronicity),
    shortOf(SURGICAL_OPTIONS, matcher.surgical),
  ]
    .filter(Boolean)
    .join(' · ');
};

/**
 * How specific a matcher is - the most specific match wins when several templates fit a
 * patient: a diagnosis family beats a bare region, a surgical flag beats a generic, and
 * chronicity breaks the remaining ties.
 */
export const specificity = (matcher = {}) =>
  (matcher.dxFamilies?.length ? 2 : 0) +
  (matcher.surgical && matcher.surgical !== ANY ? 2 : 0) +
  (matcher.chronicity && matcher.chronicity !== ANY ? 1 : 0);

export const specificityLabel = (matcher) => {
  const score = specificity(matcher);
  if (score === 0) return 'Region generic';
  if (score <= 2) return 'Specific';
  return 'Highly specific';
};

const flagsMeet = (a, b) => !a || !b || a === ANY || b === ANY || a === b;
// "over 6 weeks" also covers "over 12 weeks".
const LONG = ['subacute', 'chronic'];
const chronicityMeets = (a, b) => flagsMeet(a, b) || (LONG.includes(a) && LONG.includes(b));

/** Could one patient match both matchers? */
export const matchersOverlap = (a = {}, b = {}) => {
  const codes = regionCodes(b.regions);
  return (
    (a.regions ?? []).some((region) => codes.has(region.code)) &&
    dxOverlap(a.dxFamilies, b.dxFamilies) &&
    flagsMeet(a.surgical, b.surgical) &&
    chronicityMeets(a.chronicity, b.chronicity)
  );
};

/**
 * Checks a matcher against the active templates (the one being edited is left out):
 * `collisions` fit the same patients with the same specificity (the engine could not choose),
 * `winsOver` / `losesTo` overlap but are settled by specificity.
 */
export const analyseMatcher = (matcher, templates = [], selfId = null) => {
  const result = { collisions: [], winsOver: [], losesTo: [] };
  if (!matcher?.regions?.length) return result;
  const score = specificity(matcher);
  templates
    .filter((item) => item.id !== selfId && item.status === TEMPLATE_STATUS.ACTIVE)
    .filter((item) => matchersOverlap(matcher, item.matcher))
    .forEach((item) => {
      const other = specificity(item.matcher);
      if (other === score) result.collisions.push(item);
      else if (other < score) result.winsOver.push(item);
      else result.losesTo.push(item);
    });
  return result;
};

/* ------------------------------------------------------------- code, version */

const CODE_REGION = {
  lumbar: 'lumbar',
  lower_back: 'lumbar',
  upper_back: 'thoracic',
  neck: 'cervical',
  forehead: 'head',
  face: 'head',
  ear: 'head',
  toes: 'foot',
  fingers: 'hand',
};
const STOP_WORDS = new Set(['the', 'and', 'with', 'for', 'post', 'pre', 'of', 'or', 'pain']);

/** "Achilles tendinopathy — mid-portion" on the ankles -> 'tpl.ankle.achilles' */
export const deriveTemplateCode = (name, regions = []) => {
  const first = sortPainAreas(regions.filter((region) => isBodyPartCode(region.code)))[0];
  const base = first ? regionBase(first.code) : '';
  const region = CODE_REGION[base] ?? (base || 'general');
  const word = trim(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .find((part) => part.length > 2 && !STOP_WORDS.has(part) && part !== region && part !== base);
  return `tpl.${region}.${word ?? 'template'}`;
};

export const TEMPLATE_CODE = /^tpl\.[a-z0-9]+(\.[a-z0-9]+(-[a-z0-9]+)*)+$/;

/** null -> '1.0'; '3.2' -> '3.3' (minor) or '4.0' (major). */
export const nextVersion = (version, bump = VERSION_BUMPS.MINOR) => {
  if (!version) return '1.0';
  const [major, minor] = String(version).split('.').map(Number);
  return bump === VERSION_BUMPS.MAJOR ? `${major + 1}.0` : `${major}.${(minor || 0) + 1}`;
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const toRoman = (index) => ROMAN[index] ?? String(index + 1);

/* --------------------------------------------------------------------- form */

export const emptyMeasure = () => ({ name: '', unit: '' });
export const emptyPhase = () => ({ name: '', timeframe: '', gate: '' });

/**
 * Formik values for a new template, an existing one, or a copy of one (`duplicate`: a new
 * draft with the same content, no code and no regions conflict by itself).
 */
export const templateInitialValues = (template, { duplicate = false } = {}) => {
  const matcher = template?.matcher ?? {};
  const documentation = template?.documentation ?? {};
  return {
    name: template ? (duplicate ? `${template.name} (copy)` : template.name) : '',
    code: template && !duplicate ? template.code : '',
    // Until someone types an id, it follows the name and the regions.
    codeEdited: Boolean(template) && !duplicate,
    description: template?.description ?? '',
    dxFamilies: (matcher.dxFamilies ?? []).join(', '),
    chronicity: matcher.chronicity ?? ANY,
    surgical: matcher.surgical ?? ANY,
    regions: (matcher.regions ?? []).map(({ code, view }) => ({ code, view })),
    measures: template?.measures?.length
      ? template.measures.map(({ name, unit }) => ({ name, unit: unit ?? '' }))
      : [emptyMeasure(), emptyMeasure(), emptyMeasure()],
    outcome: {
      name: template?.outcome?.name ?? '',
      cadenceDays: String(template?.outcome?.cadenceDays ?? 14),
      maxScore: template?.outcome?.maxScore != null ? String(template.outcome.maxScore) : '',
    },
    phases: template?.phases?.length
      ? template.phases.map(({ name, timeframe, gate }) => ({
          name,
          timeframe: timeframe ?? '',
          gate,
        }))
      : [emptyPhase(), emptyPhase()],
    codes: (template?.codes ?? []).map(({ code, usage }) => ({ code, usage: usage ?? '' })),
    subjectivePrompts: documentation.subjectivePrompts ?? '',
    hepStartingSet: documentation.hepStartingSet ?? '',
    progressNoteEvery: String(documentation.progressNoteEvery ?? 10),
    bump: VERSION_BUMPS.MINOR,
    changeNote: '',
  };
};

/** The matcher described by the form (used by the live engine checks and the review). */
export const matcherFromValues = (values) => ({
  regions: (values.regions ?? []).filter((region) => isBodyPartCode(region.code)),
  dxFamilies: parseDxFamilies(values.dxFamilies).filter(isDxFamily),
  chronicity: values.chronicity || ANY,
  surgical: values.surgical || ANY,
});

const number = (value) => (trim(value) === '' ? null : Number(value));

/**
 * Formik values -> the create / update payload. `status` is 'draft' or 'active' (publish);
 * blank rows are dropped so a half-filled draft can be saved.
 */
export const toTemplatePayload = (values, status, { published = false } = {}) => {
  const publishing = status === TEMPLATE_STATUS.ACTIVE;
  const outcomeName = trim(values.outcome?.name);
  return {
    name: trim(values.name),
    code: trim(values.code).toLowerCase(),
    description: trim(values.description) || null,
    status,
    matcher: {
      regions: sortPainAreas(
        (values.regions ?? []).filter((region) => isBodyPartCode(region.code)),
      ).map(({ code, view }) => ({ code, view })),
      dxFamilies: parseDxFamilies(values.dxFamilies),
      chronicity: values.chronicity || ANY,
      surgical: values.surgical || ANY,
    },
    measures: (values.measures ?? [])
      .map((measure) => ({ name: trim(measure.name), unit: trim(measure.unit) || null }))
      .filter((measure) => measure.name),
    outcome: outcomeName
      ? {
          name: outcomeName,
          cadenceDays: number(values.outcome.cadenceDays),
          maxScore: number(values.outcome.maxScore),
        }
      : null,
    phases: (values.phases ?? [])
      .map((phase) => ({
        name: trim(phase.name),
        timeframe: trim(phase.timeframe) || null,
        gate: trim(phase.gate),
      }))
      .filter((phase) => phase.name || phase.gate),
    codes: (values.codes ?? []).map((item) => ({
      code: item.code,
      usage: trim(item.usage) || null,
    })),
    documentation: {
      subjectivePrompts: trim(values.subjectivePrompts) || null,
      hepStartingSet: trim(values.hepStartingSet) || null,
      progressNoteEvery: number(values.progressNoteEvery),
    },
    // A template that is already published gets a new version; the first publish is v1.0.
    ...(publishing && published
      ? { bump: values.bump, changeNote: trim(values.changeNote) || null }
      : {}),
  };
};

/* ------------------------------------------------------------------ summary */

/** Counts for the library header. */
export const summarizeTemplates = (templates = []) => {
  const active = templates.filter((item) => item.status === TEMPLATE_STATUS.ACTIVE);
  const regions = new Set(
    active.flatMap((item) => item.matcher.regions.map((region) => regionBase(region.code))),
  );
  return {
    total: templates.length,
    active: active.length,
    drafts: templates.filter((item) => item.status === TEMPLATE_STATUS.DRAFT).length,
    regions: regions.size,
    patients: active.reduce((sum, item) => sum + (item.patients?.length ?? 0), 0),
  };
};

/** Active templates as mapping rows: body order, most specific first within a region. */
export const toMappingRows = (templates = []) =>
  templates
    .filter((item) => item.status === TEMPLATE_STATUS.ACTIVE)
    .map((item) => ({
      template: item,
      first: sortPainAreas(item.matcher.regions)[0]?.code ?? '',
      score: specificity(item.matcher),
    }))
    .sort((a, b) => {
      const order = sortPainAreas([{ code: a.first }, { code: b.first }]);
      if (regionBase(a.first) !== regionBase(b.first)) return order[0].code === a.first ? -1 : 1;
      return b.score - a.score || a.template.name.localeCompare(b.template.name);
    })
    .map(({ template }) => template);
