import { useCallback, useEffect, useRef } from 'react';

/** Returns a stable `isMounted()` getter to guard async state updates. */
export const useMounted = () => {
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return useCallback(() => mountedRef.current, []);
};
