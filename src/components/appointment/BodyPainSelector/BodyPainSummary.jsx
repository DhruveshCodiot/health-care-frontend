import { useMemo } from 'react';
import BodyDiagram from './BodyDiagram';
import SelectedPainAreas from './SelectedPainAreas';
import {
  BODY_GENDERS,
  BODY_VIEWS,
  PAIN_DURATION_OPTIONS,
  PAIN_SEVERITY_OPTIONS,
  PAIN_TYPE_OPTIONS,
  isBodyPartCode,
  optionLabel,
} from './bodyParts.config';
import styles from './BodyPainSelector.module.css';

/**
 * Read-only pain map: front and back figures with the recorded areas highlighted, the area
 * chips, and the pain details. Used on the review step and the appointment details page.
 *
 * @param {{ areas?: Array<{code: string, view: string}>, gender?: string, description?: string,
 *   severity?: string, duration?: string, type?: string, emptyText?: string }} props
 */
const BodyPainSummary = ({
  areas = [],
  gender = BODY_GENDERS.MALE,
  description,
  severity,
  duration,
  type,
  emptyText = 'No pain areas recorded.',
}) => {
  const valid = useMemo(() => areas.filter((area) => isBodyPartCode(area.code)), [areas]);
  const selectedCodes = useMemo(() => new Set(valid.map((area) => area.code)), [valid]);
  const facts = [
    ['Severity', optionLabel(PAIN_SEVERITY_OPTIONS, severity)],
    ['Duration', optionLabel(PAIN_DURATION_OPTIONS, duration)],
    ['Type', optionLabel(PAIN_TYPE_OPTIONS, type)],
  ].filter(([, value]) => value);

  return (
    <div className={styles.summary}>
      {valid.length > 0 && (
        <div className={styles.summaryFigures}>
          <BodyDiagram
            gender={gender}
            view={BODY_VIEWS.FRONT}
            selectedCodes={selectedCodes}
            readOnly
            compact
          />
          <BodyDiagram
            gender={gender}
            view={BODY_VIEWS.BACK}
            selectedCodes={selectedCodes}
            readOnly
            compact
          />
        </div>
      )}
      <div className={styles.summaryText}>
        <SelectedPainAreas areas={valid} title="Pain areas" emptyText={emptyText} />
        {facts.length > 0 && (
          <dl className={styles.facts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={label === 'Severity' ? styles[`severity-${severity}`] : undefined}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {description && (
          <div className={styles.description}>
            <h4>Symptoms</h4>
            <p>{description}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default BodyPainSummary;
