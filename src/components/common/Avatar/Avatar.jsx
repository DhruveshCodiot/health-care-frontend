import { useState } from 'react';
import clsx from 'clsx';
import { getInitials, hashString } from '@/utils/helpers';
import styles from './Avatar.module.css';

const TONES = ['blue', 'teal', 'amber', 'rose', 'violet', 'sky', 'green'];

/**
 * Image avatar with deterministic coloured-initials fallback.
 * @param {{ name?: string, src?: string, size?: 'xs'|'sm'|'md'|'lg'|'xl', status?: 'online'|'busy'|'away' }} props
 */
const Avatar = ({ name = '', src, size = 'md', status, className }) => {
  // Track which src failed so a new src gets a fresh attempt.
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = Boolean(src) && failedSrc === src;
  const tone = TONES[Math.abs(hashString(name)) % TONES.length];
  const showImage = src && !failed;

  return (
    <span className={clsx(styles.avatar, styles[size], !showImage && styles[tone], className)}>
      {showImage ? (
        <img src={src} alt={name} onError={() => setFailedSrc(src)} loading="lazy" />
      ) : (
        <span aria-hidden={Boolean(name)}>{getInitials(name) || '?'}</span>
      )}
      {!showImage && name && <span className="sr-only">{name}</span>}
      {status && <span className={clsx(styles.status, styles[status])} aria-label={status} />}
    </span>
  );
};

export default Avatar;
