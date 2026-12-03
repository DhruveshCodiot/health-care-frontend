import clsx from 'clsx';
import { Check, Hourglass, TriangleAlert } from 'lucide-react';
import styles from './Templates.module.css';

const ICONS = { ok: Check, warn: TriangleAlert, wait: Hourglass };

/** The live checks as a list (step 1 and the review). */
const EngineChecks = ({ checks }) => (
  <ul className={styles.checks} aria-label="Engine checks" aria-live="polite">
    {checks.lines.map(({ tone, title, text }) => {
      const Icon = ICONS[tone];
      return (
        <li key={title} className={clsx(styles.check, styles[`check-${tone}`])}>
          <span className={styles.checkIcon} aria-hidden="true">
            <Icon size={13} />
          </span>
          <div>
            <strong>{title}</strong>
            <p>{text}</p>
          </div>
        </li>
      );
    })}
  </ul>
);

export default EngineChecks;
