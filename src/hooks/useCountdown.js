import { useEffect, useState } from 'react';

const secondsUntil = (target) =>
  target ? Math.max(0, Math.ceil((new Date(target).getTime() - Date.now()) / 1000)) : 0;

/**
 * Whole seconds remaining until `target` (ISO string / Date), ticking once per second.
 * Returns 0 when there is no target or it has passed.
 */
export const useCountdown = (target) => {
  const [seconds, setSeconds] = useState(() => secondsUntil(target));

  useEffect(() => {
    setSeconds(secondsUntil(target));
    if (!target) return undefined;
    const timer = setInterval(() => {
      const next = secondsUntil(target);
      setSeconds(next);
      if (next === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [target]);

  return seconds;
};

/** 75 -> "1:15" */
export const formatCountdown = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
