import { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Download, KeySquare, Printer } from 'lucide-react';
import Button from '@/components/common/Button';
import { APP_CONFIG } from '@/config/app.config';
import { Checkbox } from '@/components/common/Input';
import { useAuth } from '@/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useToast } from '@/hooks/useToast';
import AuthHeader from '../components/AuthHeader';
import styles from '../components/Auth.module.css';

const toText = (codes, email) =>
  [
    `${APP_CONFIG.shortName} recovery codes`,
    email ? `Account: ${email}` : null,
    `Saved: ${new Date().toLocaleString()}`,
    '',
    'Each code works once. Keep them somewhere safe and private.',
    '',
    ...codes,
  ]
    .filter((line) => line !== null)
    .join('\n');

/**
 * Shown once, right after MFA setup. The codes exist only in memory and are dropped when
 * the user confirms they saved them (they cannot be shown again).
 */
const RecoveryCodesPage = () => {
  useDocumentTitle('Save your recovery codes');
  const { recoveryCodes, user, acknowledgeRecoveryCodes } = useAuth();
  const codes = recoveryCodes ?? [];
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = toText(codes, user?.email);

  // Warn before closing the tab while the codes are still unsaved.
  useEffect(() => {
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy', 'Select the codes and copy them manually.');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'recovery-codes.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <span className={styles.mfaIcon} aria-hidden="true">
        <KeySquare size={26} />
      </span>
      <AuthHeader
        title="Save your recovery codes"
        subtitle="If you lose your phone, each of these codes lets you sign in once. This is the only time they are shown."
      />

      <ol className={styles.recoveryCodes} aria-label="Recovery codes">
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ol>

      <div className={styles.recoveryActions}>
        <Button variant="outline" size="sm" icon={copied ? Check : Copy} onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button variant="outline" size="sm" icon={Download} onClick={download}>
          Download
        </Button>
        <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
          Print
        </Button>
      </div>

      <div className={styles.form}>
        <Checkbox
          label="I have saved these recovery codes somewhere safe"
          checked={saved}
          onChange={(event) => setSaved(event.target.checked)}
        />
        <Button
          size="lg"
          fullWidth
          iconRight={ArrowRight}
          disabled={!saved}
          onClick={acknowledgeRecoveryCodes}
        >
          Continue
        </Button>
      </div>
    </>
  );
};

export default RecoveryCodesPage;
