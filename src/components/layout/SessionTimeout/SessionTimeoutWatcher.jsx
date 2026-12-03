import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Clock, LogOut } from 'lucide-react';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import { addToast } from '@/app/slices/notificationSlice';
import {
  logout,
  refreshSession,
  selectAbsoluteExpiresAt,
  selectIdleExpiresAt,
  sessionExpired,
} from '@/features/auth/authSlice';
import { formatCountdown, useCountdown } from '@/hooks/useCountdown';
import { API_ERRORS } from '@/services/api/apiErrors';
import { formatTime } from '@/utils/formatDate';

const CHECK_INTERVAL_MS = 5_000;
/** Show the "you will be signed out" warning this long before the idle deadline. */
const WARNING_MS = 60_000;
/** User counts as active if they interacted this recently. */
const ACTIVITY_WINDOW_MS = 60_000;
/** While the user is active, quietly extend the session once it gets this close to idling out. */
const KEEPALIVE_MS = 3 * 60_000;
/** Heads-up before the hard (absolute) limit, which cannot be extended. */
const ABSOLUTE_NOTICE_MS = 5 * 60_000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

/**
 * The API ends sessions after an idle period and at an absolute limit. Hospital data is
 * still served by the mock API, so ordinary use would not reset the server's idle timer:
 * while the user is active this watcher calls GET /auth/session as a keep-alive. When the
 * user is away it warns a minute before the session ends ("Stay signed in" = GET /auth/session).
 */
const SessionTimeoutWatcher = () => {
  const dispatch = useDispatch();
  const idleExpiresAt = useSelector(selectIdleExpiresAt);
  const absoluteExpiresAt = useSelector(selectAbsoluteExpiresAt);
  const [warningOpen, setWarningOpen] = useState(false);
  const [extending, setExtending] = useState(false);
  const lastActivityRef = useRef(Date.now());
  const refreshingRef = useRef(false);
  const absoluteNoticeRef = useRef(null);
  const secondsLeft = useCountdown(warningOpen ? idleExpiresAt : null);

  const extend = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      await dispatch(refreshSession()).unwrap();
    } catch {
      /* A 401 here is handled centrally (signed out). */
    } finally {
      refreshingRef.current = false;
    }
  }, [dispatch]);

  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    ACTIVITY_EVENTS.forEach((type) => window.addEventListener(type, markActive, { passive: true }));
    return () => ACTIVITY_EVENTS.forEach((type) => window.removeEventListener(type, markActive));
  }, []);

  useEffect(() => {
    if (!idleExpiresAt) return undefined;

    const check = () => {
      const now = Date.now();
      const idleLeft = new Date(idleExpiresAt).getTime() - now;
      const absoluteLeft = absoluteExpiresAt
        ? new Date(absoluteExpiresAt).getTime() - now
        : Infinity;

      if (idleLeft <= 0 || absoluteLeft <= 0) {
        setWarningOpen(false);
        dispatch(sessionExpired(API_ERRORS.SESSION_EXPIRED));
        return;
      }

      if (absoluteLeft <= ABSOLUTE_NOTICE_MS && absoluteNoticeRef.current !== absoluteExpiresAt) {
        absoluteNoticeRef.current = absoluteExpiresAt;
        dispatch(
          addToast({
            type: 'warning',
            title: 'Your session ends soon',
            message: `For security you'll be signed out at ${formatTime(absoluteExpiresAt)}. Save your work.`,
            duration: 15_000,
          }),
        );
      }

      const active = now - lastActivityRef.current <= ACTIVITY_WINDOW_MS;
      if (active && idleLeft <= KEEPALIVE_MS && absoluteLeft > idleLeft) {
        setWarningOpen(false);
        extend();
        return;
      }
      setWarningOpen(idleLeft <= WARNING_MS);
    };

    check();
    const timer = setInterval(check, CHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [idleExpiresAt, absoluteExpiresAt, dispatch, extend]);

  const staySignedIn = async () => {
    setExtending(true);
    lastActivityRef.current = Date.now();
    await extend();
    setExtending(false);
    setWarningOpen(false);
  };

  return (
    <Modal
      open={warningOpen}
      onClose={staySignedIn}
      size="sm"
      role="alertdialog"
      title="Are you still there?"
      description={`For security, you will be signed out in ${formatCountdown(secondsLeft)}.`}
      footer={
        <>
          <Button variant="outline" icon={LogOut} onClick={() => dispatch(logout())}>
            Sign out
          </Button>
          <Button icon={Clock} loading={extending} onClick={staySignedIn} data-autofocus>
            Stay signed in
          </Button>
        </>
      }
    />
  );
};

export default SessionTimeoutWatcher;
