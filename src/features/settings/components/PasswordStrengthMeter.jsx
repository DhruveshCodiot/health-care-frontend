import clsx from 'clsx';
import { Check, Circle } from 'lucide-react';
import { PASSWORD_MIN_LENGTH, PATTERNS, getPasswordStrength } from '@/validations/commonValidation';
import styles from './Settings.module.css';

const REQUIREMENTS = [
  {
    key: 'length',
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (value) => value.length >= PASSWORD_MIN_LENGTH,
  },
  {
    key: 'case',
    label: 'Upper & lower case letters',
    test: (value) => PATTERNS.PASSWORD_UPPER.test(value) && PATTERNS.PASSWORD_LOWER.test(value),
  },
  { key: 'number', label: 'A number', test: (value) => PATTERNS.PASSWORD_NUMBER.test(value) },
  {
    key: 'special',
    label: 'A special character',
    test: (value) => PATTERNS.PASSWORD_SPECIAL.test(value),
  },
];

const LEVELS = [1, 2, 3, 4];

/** Four-step strength meter plus a requirement checklist for the new password. */
const PasswordStrengthMeter = ({ password = '' }) => {
  const { score, label } = getPasswordStrength(password);
  return (
    <div className={styles.strength}>
      <div className={styles.strengthBars} aria-hidden="true">
        {LEVELS.map((level) => (
          <span
            key={level}
            className={clsx(styles.strengthBar, level <= score && styles[`level${score}`])}
          />
        ))}
      </div>
      <span className={styles.strengthLabel} aria-live="polite">
        Password strength: {password ? label : '—'}
      </span>
      <ul className={styles.requirements} aria-label="Password requirements">
        {REQUIREMENTS.map((requirement) => {
          const met = requirement.test(password);
          const Icon = met ? Check : Circle;
          return (
            <li
              key={requirement.key}
              className={clsx(styles.requirement, met && styles.requirementMet)}
            >
              <Icon size={12} aria-hidden="true" />
              {requirement.label}
              <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PasswordStrengthMeter;
