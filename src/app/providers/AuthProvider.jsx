import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { bootstrapSession } from '@/features/auth/authSlice';

/**
 * Restores the session on app start / page reload with GET /auth/session
 * (200 -> route on `state`, 401 -> login). Cross-tab sign-out and 401 handling are wired
 * in main.jsx via the API client.
 */
const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    dispatch(bootstrapSession());
  }, [dispatch]);

  return children;
};

export default AuthProvider;
