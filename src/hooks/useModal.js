import { useCallback, useState } from 'react';

/**
 * Open/close state for modals, drawers and dialogs, with an optional payload
 * (e.g. the row being edited or deleted).
 */
export const useModal = (initialOpen = false) => {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [data, setData] = useState(null);

  const open = useCallback((payload = null) => {
    setData(payload);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    setData(null);
  }, []);

  const toggle = useCallback(() => setIsOpen((current) => !current), []);

  return { isOpen, data, open, close, toggle };
};
