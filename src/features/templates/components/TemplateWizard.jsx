import { useEffect, useMemo, useRef, useState } from 'react';
import { Form, useFormikContext } from 'formik';
import { ArrowLeft, ArrowRight, Check, Save } from 'lucide-react';
import { Button } from '@/components/common';
import { WIZARD_STEPS as STEPS } from '../templateConstants';
import { matcherFromValues } from '../templateHelpers';
import { useEngineChecks } from '../useEngineChecks';
import { CodesStep, MatcherStep, MeasuresStep, PhasesStep, ReviewStep } from './WizardSteps';
import styles from './Templates.module.css';

const LAST_STEP = STEPS.length - 1;

/** Marks a value and everything inside it as touched, so nested field errors show. */
const touchDeep = (value) => {
  if (Array.isArray(value)) return value.map(touchDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, touchDeep(item)]));
  }
  return true;
};

const stepHasError = (step, errors) => step.fields.some((field) => errors[field]);

/** The five steps as a progress bar; any step can be opened by clicking it. */
const Stepper = ({ step, completed, onSelect }) => (
  <nav aria-label="Template authoring progress" className={styles.stepper}>
    <ol>
      {STEPS.map((item, index) => {
        const state = index === step ? 'current' : completed[index] ? 'done' : 'todo';
        return (
          <li key={item.key} className={styles[`step-${state}`]}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={index === step ? 'step' : undefined}
            >
              <span className={styles.stepNumber} aria-hidden="true">
                {state === 'done' ? <Check size={13} /> : index + 1}
              </span>
              <span className={styles.stepText}>
                <strong>{item.title}</strong>
                <span>{item.caption}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  </nav>
);

/**
 * The template authoring wizard (inside the page's <Formik>): name & matcher, objective set,
 * phases & gates, codes & cadence, review & publish. Only the open step is rendered; the
 * values live in Formik, so they survive moving around. "Continue" validates the step it leaves. Nothing exists until the
 * template is published or saved as a draft.
 *
 * @param {{ editor: ReturnType<typeof import('../templateHooks').useTemplateEditor>,
 *   onCancel: () => void }} props
 */
const TemplateWizard = ({ editor, onCancel }) => {
  const formik = useFormikContext();
  const { values, errors, touched, validateForm, setTouched, isSubmitting, submitCount } = formik;
  const { template, templates, published } = editor;
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState(() => new Set([0]));
  const [attempted, setAttempted] = useState(() => new Set());
  const [focusRequest, setFocusRequest] = useState(0);
  const panelRef = useRef(null);
  const handledSubmitRef = useRef(0);

  const { regions, dxFamilies, chronicity, surgical } = values;
  const matcher = useMemo(
    () => matcherFromValues({ regions, dxFamilies, chronicity, surgical }),
    [regions, dxFamilies, chronicity, surgical],
  );
  const checks = useEngineChecks(matcher, templates, template?.id ?? null);

  const goTo = (index) => {
    setStep(index);
    setVisited((current) => new Set(current).add(index));
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const requestFocus = () => setFocusRequest((count) => count + 1);

  const goNext = async () => {
    const nextErrors = await validateForm();
    const { fields } = STEPS[step];
    setTouched(
      {
        ...touched,
        ...Object.fromEntries(fields.map((field) => [field, touchDeep(values[field])])),
      },
      false,
    );
    setAttempted((current) => new Set(current).add(step));
    if (stepHasError(STEPS[step], nextErrors)) {
      requestFocus();
      return;
    }
    goTo(Math.min(step + 1, LAST_STEP));
  };

  const saveDraft = async () => {
    const saved = await editor.saveDraft(values, formik);
    if (!saved) {
      goTo(0);
      requestFocus();
    }
  };

  // After a failed publish (client or server errors), open the first step with a problem.
  useEffect(() => {
    if (isSubmitting || submitCount === handledSubmitRef.current) return;
    handledSubmitRef.current = submitCount;
    const target = STEPS.findIndex((item) => stepHasError(item, errors));
    if (target === -1) return;
    setStep(target);
    requestFocus();
  }, [isSubmitting, submitCount, errors]);

  // Move focus to the first invalid control of the visible step.
  useEffect(() => {
    if (!focusRequest) return;
    const panel = panelRef.current;
    const invalid = panel?.querySelector('[aria-invalid="true"], [role="alert"]');
    const target = invalid?.matches('[role="alert"]')
      ? panel.querySelector('[role="checkbox"], input, select, textarea')
      : invalid;
    target?.focus?.();
    target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [focusRequest, step]);

  // Enter in a field moves on a step instead of publishing early.
  const handleKeyDown = (event) => {
    if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return;
    event.preventDefault();
    if (step < LAST_STEP) goNext();
  };

  const completed = STEPS.map(
    (item, index) => index !== step && visited.has(index) && !stepHasError(item, errors),
  );
  const problems = STEPS.slice(0, LAST_STEP)
    .map((item, index) => ({ index, title: item.title, bad: stepHasError(item, errors) }))
    .filter((item) => item.bad);
  const showErrors = (index) => attempted.has(index) || submitCount > 0;

  const panels = [
    <MatcherStep key="matcher" checks={checks} published={published} />,
    <MeasuresStep key="measures" showErrors={showErrors(1)} />,
    <PhasesStep key="phases" showErrors={showErrors(2)} />,
    <CodesStep key="codes" showErrors={showErrors(3)} />,
    <ReviewStep
      key="review"
      template={template}
      published={published}
      checks={checks}
      matcher={matcher}
      problems={problems}
      onGoTo={goTo}
      onSaveDraft={saveDraft}
    />,
  ];

  return (
    <Form noValidate aria-label="Template" className={styles.wizard} onKeyDown={handleKeyDown}>
      <Stepper step={step} completed={completed} onSelect={goTo} />

      {/* Only the open step is rendered: the values live in Formik, so nothing is lost. */}
      <section
        key={STEPS[step].key}
        ref={panelRef}
        aria-label={STEPS[step].title}
        className={styles.panelActive}
      >
        {panels[step]}
      </section>

      <div className={styles.actions}>
        {step === 0 ? (
          <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        ) : (
          <Button
            variant="ghost"
            icon={ArrowLeft}
            onClick={() => goTo(step - 1)}
            disabled={isSubmitting}
          >
            Back
          </Button>
        )}
        <span className={styles.stepCount}>
          Step {step + 1} of {STEPS.length}
        </span>
        <div className={styles.actionsEnd}>
          {!published && step < LAST_STEP && (
            <Button variant="outline" icon={Save} onClick={saveDraft} disabled={isSubmitting}>
              Save draft
            </Button>
          )}
          {step < LAST_STEP && (
            <Button iconRight={ArrowRight} onClick={goNext} disabled={isSubmitting}>
              {STEPS[step].next}
            </Button>
          )}
        </div>
      </div>
    </Form>
  );
};

export default TemplateWizard;
