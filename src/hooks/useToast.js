import { useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { addToast } from '@/app/slices/notificationSlice';

/**
 * @example
 * const toast = useToast();
 * toast.success('Patient created successfully');
 * toast.error('Unable to load patients', error.message);
 */
export const useToast = () => {
  const dispatch = useDispatch();

  return useMemo(() => {
    const show =
      (type) =>
      (title, message, options = {}) =>
        dispatch(addToast({ type, title, message, ...options }));
    return {
      success: show('success'),
      error: show('error'),
      warning: show('warning'),
      info: show('info'),
    };
  }, [dispatch]);
};
