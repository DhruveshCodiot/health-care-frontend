import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openDialogs = 0;

/**
 * Accessible dialog behaviour shared by Modal and Drawer:
 * focus trap, Escape to close, scroll lock and focus restoration.
 */
export const useDialog = ({ open, onClose, closeOnEscape = true }) => {
  const containerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    openDialogs += 1;
    document.body.style.overflow = 'hidden';

    const container = containerRef.current;
    const focusFirst = () => {
      const target =
        container?.querySelector('[data-autofocus]') ??
        container?.querySelector(FOCUSABLE) ??
        container;
      target?.focus();
    };
    const frame = requestAnimationFrame(focusFirst);

    const handleKeyDown = (event) => {
      // a field whose suggestion list is open (`data-owns-escape`) closes that list first
      const ownsEscape = event.target?.hasAttribute?.('data-owns-escape');
      if (event.key === 'Escape' && closeOnEscape && !ownsEscape) {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !container) return;
      const focusable = [...container.querySelectorAll(FOCUSABLE)];
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    container?.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      container?.removeEventListener('keydown', handleKeyDown);
      openDialogs -= 1;
      if (openDialogs === 0) document.body.style.overflow = '';
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [open, closeOnEscape]);

  return containerRef;
};
