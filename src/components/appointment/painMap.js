/**
 * Which body pain map the appointment screens use. Both store the same `painAreas` value
 * (`[{ code, view }]` with the same region codes), so switching never affects saved data.
 *
 * - 'anatomy': gender-neutral muscle-style figure, front and back side by side (new).
 * - 'classic': the earlier male / female figure with a front / back toggle.
 *
 * To go back to the earlier map, change this one value to 'classic'.
 */
import { AnatomyPainSummary, FormAnatomyPainSelector } from './AnatomyPainMap';
import { BodyPainSummary, FormBodyPainSelector } from './BodyPainSelector';

export const PAIN_MAP_STYLE = 'anatomy';

const isAnatomy = PAIN_MAP_STYLE === 'anatomy';

/** Formik field for `painAreas` (props: `fallbackGender` is used by the classic map only). */
export const FormPainMap = isAnatomy ? FormAnatomyPainSelector : FormBodyPainSelector;

/** Read-only summary (props: `areas`, `gender`, `description`, `severity`, `duration`, `type`). */
export const PainMapSummary = isAnatomy ? AnatomyPainSummary : BodyPainSummary;
