import { useEffect } from 'react';
import { FieldArray, useFormikContext } from 'formik';
import clsx from 'clsx';
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  Plus,
  Rocket,
  Save,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { Badge, Button, Card, Checkbox, Select } from '@/components/common';
import { FormAlert, FormInput, FormTextarea, useFormField } from '@/components/form';
import {
  CHRONICITY_OPTIONS,
  CODE_USAGE_SUGGESTIONS,
  CPT_CATALOGUE,
  OUTCOME_MEASURES,
  SURGICAL_OPTIONS,
  TEMPLATE_LIMITS,
  UNIT_SUGGESTIONS,
  VERSION_BUMPS,
  cptName,
} from '../templateConstants';
import {
  deriveTemplateCode,
  emptyMeasure,
  emptyPhase,
  matcherText,
  nextVersion,
  toRoman,
} from '../templateHelpers';
import EngineChecks from './EngineChecks';
import RegionField from './RegionField';
import styles from './Templates.module.css';

const filled = (value) => String(value ?? '').trim() !== '';

/** An array-level problem ("Add at least one measure"), once the step has been attempted. */
const ListError = ({ error, show }) =>
  show && typeof error === 'string' ? (
    <p className={styles.listError} role="alert">
      {error}
    </p>
  ) : null;

/** A select whose every option is a real choice (no "Select…" placeholder row). */
const ChoiceSelect = ({ name, ...rest }) => {
  const { field, error, isSubmitting } = useFormField(name);
  return <Select id={name} {...field} error={error} disabled={isSubmitting} {...rest} />;
};

const Explainer = ({ title, children }) => (
  <Card title={title}>
    <div className={styles.explainer}>{children}</div>
  </Card>
);

/* --------------------------------------------------------- 1 · name & matcher */

export const MatcherStep = ({ checks, published }) => {
  const { values, setFieldValue } = useFormikContext();
  const { name, regions, code, codeEdited } = values;

  // The id follows the name and the regions until someone types their own.
  useEffect(() => {
    if (codeEdited) return;
    const next = filled(name) ? deriveTemplateCode(name, regions) : '';
    if (next !== code) setFieldValue('code', next);
  }, [name, regions, code, codeEdited, setFieldValue]);

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <Card framed title="What it is">
          <div className="form-grid">
            <FormInput
              name="name"
              label="Template name"
              placeholder="e.g. Achilles tendinopathy — mid-portion"
              required
              autoFocus
            />
            <FormInput
              name="code"
              label="Id"
              className="mono"
              placeholder="tpl.region.name"
              required
              disabled={published}
              helperText={
                published
                  ? 'The id is fixed once a template is published.'
                  : codeEdited
                    ? 'Clear the field to derive it from the name again.'
                    : 'Derived from the name and the regions.'
              }
              onChange={(event) => {
                setFieldValue('code', event.target.value);
                setFieldValue('codeEdited', filled(event.target.value));
              }}
            />
            <FormInput
              name="dxFamilies"
              label="Dx family"
              placeholder="e.g. M76.6"
              helperText="ICD-10 code prefixes, separated by commas. Empty = any diagnosis in the region."
            />
            <div className={styles.pair}>
              <ChoiceSelect name="chronicity" label="Chronicity" options={CHRONICITY_OPTIONS} />
              <ChoiceSelect name="surgical" label="Surgical" options={SURGICAL_OPTIONS} />
            </div>
            <FormInput
              name="description"
              label="Note for the mapping"
              placeholder="e.g. Beats the conservative template on the surgical flag"
              containerClassName="span-2"
            />
          </div>
        </Card>

        <Card
          framed
          title="Where it applies"
          subtitle="One template can own several regions. It fires when a complaint lands on any selected region and the dx family matches."
          actions={<Badge variant="info">multi-select</Badge>}
        >
          <RegionField />
        </Card>
      </div>

      <aside className={styles.aside}>
        <Card
          title="The engine, checking as you type"
          actions={
            <Badge variant="success" dot>
              live
            </Badge>
          }
        >
          <EngineChecks checks={checks} />
        </Card>
      </aside>
    </div>
  );
};

/* ----------------------------------------------------------- 2 · objective set */

export const MeasuresStep = ({ showErrors }) => {
  const { values, errors, setFieldValue, isSubmitting } = useFormikContext();
  const columns = values.measures.filter((measure) => filled(measure.name));
  const outcome = values.outcome;

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <Card
          framed
          title="The objective set"
          subtitle="Measured every visit — these become the chart columns."
        >
          <FieldArray name="measures">
            {({ push, remove }) => (
              <div className={styles.rows}>
                <div className={styles.rowsHead} aria-hidden="true">
                  <span />
                  <span>Measure</span>
                  <span>Unit</span>
                  <span />
                </div>
                {values.measures.map((_, index) => (
                  <div
                    key={index}
                    role="group"
                    aria-label={`Measure ${index + 1}`}
                    className={styles.row}
                  >
                    <span className={styles.rowIndex} aria-hidden="true">
                      {index + 1}
                    </span>
                    <FormInput
                      name={`measures.${index}.name`}
                      label="Measure name"
                      hideLabel
                      placeholder="e.g. Single-leg heel raises to fatigue"
                    />
                    <FormInput
                      name={`measures.${index}.unit`}
                      label="Unit"
                      hideLabel
                      placeholder="reps"
                      list="template-units"
                    />
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => remove(index)}
                      disabled={isSubmitting || values.measures.length === 1}
                      aria-label={`Remove measure ${index + 1}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <ListError error={errors.measures} show={showErrors} />
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    onClick={() => push(emptyMeasure())}
                    disabled={values.measures.length >= TEMPLATE_LIMITS.MEASURES}
                  >
                    Add measure
                  </Button>
                </div>
              </div>
            )}
          </FieldArray>
          <datalist id="template-units">
            {UNIT_SUGGESTIONS.map((unit) => (
              <option key={unit} value={unit} />
            ))}
          </datalist>
        </Card>

        <Card
          framed
          title="Outcome measure"
          subtitle="Optional. The cadence becomes a to-do the engine raises by itself."
        >
          <div className={styles.outcome}>
            <FormInput
              name="outcome.name"
              label="Outcome measure"
              placeholder="e.g. VISA-A"
              list="template-outcomes"
              onChange={(event) => {
                const value = event.target.value;
                setFieldValue('outcome.name', value);
                const known = OUTCOME_MEASURES.find((item) => item.name === value.trim());
                if (known && !filled(outcome.maxScore))
                  setFieldValue('outcome.maxScore', String(known.maxScore));
              }}
            />
            <FormInput
              name="outcome.cadenceDays"
              label="Re-score every"
              inputMode="numeric"
              trailing={<span className={styles.unit}>days</span>}
            />
            <FormInput
              name="outcome.maxScore"
              label="Maximum score"
              inputMode="numeric"
              placeholder="100"
            />
          </div>
          <datalist id="template-outcomes">
            {OUTCOME_MEASURES.map((item) => (
              <option key={item.name} value={item.name} />
            ))}
          </datalist>
        </Card>
      </div>

      <aside className={styles.aside}>
        <Explainer title="What this configures">
          <p>
            Each measure becomes a column in the record and a field the scribe fills from the room.
            The outcome cadence becomes a reminder on the patient&rsquo;s chart.
          </p>
          <div className={styles.preview} aria-label="Chart columns preview">
            <span className={styles.previewLabel}>Chart columns</span>
            <ul>
              <li>Visit</li>
              {columns.map((measure, index) => (
                <li key={index}>
                  {measure.name}
                  {filled(measure.unit) && <em>{measure.unit}</em>}
                </li>
              ))}
              {filled(outcome.name) && (
                <li className={styles.previewOutcome}>
                  {outcome.name}
                  {filled(outcome.maxScore) && <em>/{outcome.maxScore}</em>}
                </li>
              )}
            </ul>
          </div>
        </Explainer>
      </aside>
    </div>
  );
};

/* ----------------------------------------------------------- 3 · phases & gates */

export const PhasesStep = ({ showErrors }) => {
  const { values, errors, isSubmitting } = useFormikContext();
  const named = values.phases.filter((phase) => filled(phase.name));

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <Card
          framed
          title="Phases, each with the gate that opens the next"
          subtitle="Write gates as measurable statements."
        >
          <FieldArray name="phases">
            {({ push, remove, move }) => (
              <div className={styles.phases}>
                {values.phases.map((_, index) => {
                  const roman = toRoman(index);
                  return (
                    <div
                      key={index}
                      role="group"
                      aria-label={`Phase ${roman}`}
                      className={styles.phase}
                    >
                      <div className={styles.phaseRail} aria-hidden="true">
                        <span className={styles.phaseBadge}>{roman}</span>
                      </div>
                      <div className={styles.phaseBody}>
                        <div className={styles.phaseTop}>
                          <FormInput
                            name={`phases.${index}.name`}
                            label={`Phase ${roman}`}
                            placeholder="e.g. Isometric loading"
                          />
                          <FormInput
                            name={`phases.${index}.timeframe`}
                            label="Timeframe"
                            placeholder="e.g. wk 0–2"
                          />
                        </div>
                        <FormTextarea
                          name={`phases.${index}.gate`}
                          label="Gate that opens the next phase"
                          placeholder="e.g. 25 single-leg raises, pain stable"
                          rows={2}
                        />
                      </div>
                      <div className={styles.phaseTools}>
                        <button
                          type="button"
                          className={styles.iconButton}
                          onClick={() => move(index, index - 1)}
                          disabled={isSubmitting || index === 0}
                          aria-label={`Move phase ${roman} up`}
                        >
                          <ArrowUp size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={styles.iconButton}
                          onClick={() => move(index, index + 1)}
                          disabled={isSubmitting || index === values.phases.length - 1}
                          aria-label={`Move phase ${roman} down`}
                        >
                          <ArrowDown size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={styles.iconButton}
                          onClick={() => remove(index)}
                          disabled={isSubmitting || values.phases.length === 1}
                          aria-label={`Remove phase ${roman}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                <ListError error={errors.phases} show={showErrors} />
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    onClick={() => push(emptyPhase())}
                    disabled={values.phases.length >= TEMPLATE_LIMITS.PHASES}
                  >
                    Add phase
                  </Button>
                </div>
              </div>
            )}
          </FieldArray>
        </Card>
      </div>

      <aside className={styles.aside}>
        <Explainer title="Why gates matter">
          <p>
            Gates are what the scribe checks in the room and what the visit screen shows as the
            phase card. &ldquo;25 single-leg raises&rdquo; is a gate; &ldquo;doing well&rdquo; is
            not.
          </p>
          {named.length > 0 && (
            <ol className={styles.timeline} aria-label="Phase path">
              {named.map((phase, index) => (
                <li key={index}>
                  <strong>{phase.name}</strong>
                  {filled(phase.timeframe) && <span>{phase.timeframe}</span>}
                </li>
              ))}
            </ol>
          )}
        </Explainer>
      </aside>
    </div>
  );
};

/* ----------------------------------------------------------- 4 · codes & cadence */

export const CodesStep = ({ showErrors }) => {
  const { values, errors, isSubmitting } = useFormikContext();

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <Card
          framed
          title="Codes it starts from"
          subtitle="Tick the procedures an evaluation on this template starts with, and when each is used."
        >
          <FieldArray name="codes">
            {({ push, remove }) => (
              <ul className={styles.codes}>
                {CPT_CATALOGUE.map((cpt) => {
                  const index = values.codes.findIndex((item) => item.code === cpt.code);
                  const on = index !== -1;
                  return (
                    <li key={cpt.code} className={clsx(styles.code, on && styles.codeOn)}>
                      <Checkbox
                        id={`template-code-${cpt.code}`}
                        checked={on}
                        disabled={isSubmitting}
                        onChange={() => (on ? remove(index) : push({ code: cpt.code, usage: '' }))}
                        label={
                          <span className={styles.codeLabel}>
                            <span className="mono">{cpt.code}</span> {cpt.name}
                            {!cpt.timed && <em>untimed</em>}
                          </span>
                        }
                      />
                      {on && (
                        <FormInput
                          name={`codes.${index}.usage`}
                          label={`When ${cpt.code} is used`}
                          hideLabel
                          placeholder="e.g. core, every phase"
                          list="template-code-usage"
                          containerClassName={styles.codeUsage}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </FieldArray>
          <ListError error={errors.codes} show={showErrors} />
          <datalist id="template-code-usage">
            {CODE_USAGE_SUGGESTIONS.map((usage) => (
              <option key={usage} value={usage} />
            ))}
          </datalist>
        </Card>

        <Card framed title="Documentation rhythm">
          <div className="form-grid">
            <div className="span-2">
              <FormTextarea
                name="subjectivePrompts"
                label="Subjective prompts"
                placeholder="e.g. morning stiffness, first steps, tolerance to load, footwear"
                rows={2}
              />
            </div>
            <FormInput
              name="hepStartingSet"
              label="HEP starting set"
              placeholder="e.g. Isometric holds · heel raises off a step"
            />
            <FormInput
              name="progressNoteEvery"
              label="Progress note every"
              inputMode="numeric"
              required
              trailing={<span className={styles.unit}>visits</span>}
            />
          </div>
        </Card>
      </div>

      <aside className={styles.aside}>
        <Explainer title="The separation that keeps this clean">
          <p>
            The template says what care <strong>starts from</strong>. What a payer pays for it is
            not this template&rsquo;s business: under Medicare these minutes pool, under a PPO they
            count per code. The payer rule packs handle that.
          </p>
        </Explainer>
      </aside>
    </div>
  );
};

/* ---------------------------------------------------------- 5 · review & publish */

export const ReviewStep = ({
  template,
  published,
  checks,
  matcher,
  problems,
  onGoTo,
  onSaveDraft,
}) => {
  const { values, status, isSubmitting } = useFormikContext();
  const version = nextVersion(template?.version, values.bump);
  const measures = values.measures.filter((measure) => filled(measure.name));
  const phases = values.phases.filter((phase) => filled(phase.name));
  const fires = matcherText(matcher);
  const ready = problems.length === 0 && !checks.blocked;

  const facts = [
    [
      'Template',
      <>
        <span className="mono">{values.code || '—'}</span> · will publish as{' '}
        <strong>v{version}</strong>
      </>,
    ],
    ['Fires when', fires || '—'],
    [
      'Measures',
      measures.length
        ? `${measures.length}${
            filled(values.outcome.name)
              ? ` · ${values.outcome.name} every ${values.outcome.cadenceDays} days`
              : ''
          }`
        : '—',
    ],
    [
      'Phases',
      phases.length ? `${phases.length} · ${phases.map((phase) => phase.name).join(' → ')}` : '—',
    ],
    [
      'Codes',
      values.codes.length
        ? values.codes.map((item) => `${item.code} ${cptName(item.code)}`).join(' · ')
        : '—',
    ],
    ['Cadence', `progress note every ${values.progressNoteEvery || '—'} visits`],
  ];

  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <Card framed title="Everything you configured">
          <dl className={styles.facts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card
          framed
          title={published ? 'The mapping row it updates' : 'The mapping row it inserts'}
        >
          <p className={styles.diff}>
            <span aria-hidden="true">{published ? '~' : '+'}</span>
            <span>
              <strong>{values.name || 'Untitled template'}</strong> →{' '}
              <span className="mono">
                {values.code} v{version}
              </span>
              {fires && ` · ${fires}`}
            </span>
          </p>
          <p className={styles.note}>
            Specificity is computed, not ordered by hand — adding a row cannot break an existing
            mapping.
          </p>
          <EngineChecks checks={checks} />
        </Card>
      </div>

      <aside className={styles.aside}>
        <Card>
          <div className={styles.publish}>
            <div className={clsx(styles.publishState, !ready && styles.publishStateWarn)}>
              {ready ? <CircleCheck size={22} /> : <TriangleAlert size={22} />}
              <strong>{ready ? 'Ready to publish' : 'Not ready yet'}</strong>
            </div>

            {problems.length > 0 && (
              <ul className={styles.problems} aria-label="Steps that need attention">
                {problems.map(({ index, title }) => (
                  <li key={title}>
                    <button type="button" onClick={() => onGoTo(index)}>
                      Step {index + 1} · {title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {problems.length === 0 && checks.blocked && (
              <p className={styles.note}>
                The matcher ties with another active template. Narrow it in step 1.
              </p>
            )}
            {ready && (
              <p className={styles.note}>
                Publishing creates v{version}
                {published ? '' : ', adds the mapping row'} and starts firing on the next matching
                evaluation. Running episodes are untouched.
              </p>
            )}

            {published && (
              <>
                <ChoiceSelect
                  name="bump"
                  label="Version"
                  options={[
                    {
                      value: VERSION_BUMPS.MINOR,
                      label: `Minor change · v${nextVersion(template.version, VERSION_BUMPS.MINOR)}`,
                    },
                    {
                      value: VERSION_BUMPS.MAJOR,
                      label: `Major change · v${nextVersion(template.version, VERSION_BUMPS.MAJOR)}`,
                    },
                  ]}
                />
                <FormInput
                  name="changeNote"
                  label="What changed"
                  placeholder="Shown in the version history"
                />
              </>
            )}

            <FormAlert>{status?.error}</FormAlert>

            <Button type="submit" icon={Rocket} loading={isSubmitting} disabled={!ready} fullWidth>
              Publish v{version}
            </Button>
            {!published && (
              <Button
                variant="outline"
                icon={Save}
                onClick={onSaveDraft}
                disabled={isSubmitting}
                fullWidth
              >
                Save as draft instead
              </Button>
            )}
          </div>
        </Card>
      </aside>
    </div>
  );
};
