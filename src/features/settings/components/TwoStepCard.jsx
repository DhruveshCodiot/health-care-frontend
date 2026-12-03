import { useSelector } from 'react-redux';
import { KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { Badge, Card } from '@/components/common';
import { selectAuth } from '@/features/auth/authSlice';
import styles from './Settings.module.css';

/** Two-step verification status from the session (authenticator app + recovery codes). */
const TwoStepCard = () => {
  const { recoveryCodesRemaining } = useSelector(selectAuth);
  const remainingLabel =
    typeof recoveryCodesRemaining === 'number'
      ? `${recoveryCodesRemaining} of 10 recovery codes left`
      : 'Single-use codes for when your phone is unavailable';

  return (
    <Card
      title="Two-step verification"
      subtitle="Required for every account. Each sign-in asks for a code from your authenticator app."
      actions={
        <Badge variant="success" dot>
          Enabled
        </Badge>
      }
    >
      <ul className={styles.mfaMethods}>
        <li className={styles.mfaMethod}>
          <span className={styles.mfaMethodIcon} aria-hidden="true">
            <Smartphone size={16} />
          </span>
          <span className={styles.mfaMethodText}>
            <strong>Authenticator app</strong>
            <span>Time-based 6-digit codes</span>
          </span>
          <ShieldCheck size={16} className={styles.mfaMethodCheck} aria-label="Active" />
        </li>
        <li className={styles.mfaMethod}>
          <span className={styles.mfaMethodIcon} aria-hidden="true">
            <KeyRound size={16} />
          </span>
          <span className={styles.mfaMethodText}>
            <strong>Recovery codes</strong>
            <span>{remainingLabel}</span>
          </span>
          <ShieldCheck size={16} className={styles.mfaMethodCheck} aria-label="Active" />
        </li>
      </ul>
    </Card>
  );
};

export default TwoStepCard;
