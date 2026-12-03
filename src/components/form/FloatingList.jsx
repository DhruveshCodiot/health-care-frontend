import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import styles from './SearchList.module.css';

const GAP = 6;
const EDGE = 8;
const MAX_HEIGHT = 300;
/** Below this much room under the field, the list opens above it (when there is more there). */
const MIN_ROOM = 180;

/**
 * The option list of a combobox, drawn in a layer above the page (portal to <body>, or to the
 * dialog the field is in) instead of inside the form. Cards, modals and drawers are their own stacking /
 * clipping contexts (frosted Glass panels especially), so a list positioned inside them gets
 * painted over by the next card or cut off. Here it always sits on top, is opaque, follows the
 * field while the page scrolls and opens upwards when there is no room below.
 *
 * `anchorRef` is the field's wrapper; the list takes its width. Remaining props go on the
 * `<ul>` (id, role, aria-label...).
 */
const FloatingList = ({ anchorRef, className, children, ...rest }) => {
  const listRef = useRef(null);
  const [box, setBox] = useState(null);
  const [host, setHost] = useState(null);

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    // Inside a dialog the list stays inside it (a modal dialog hides everything outside it
    // from assistive technology), placed against the dialog's own box.
    const dialog = anchor.closest('[role="dialog"]');
    const frame = dialog?.getBoundingClientRect();
    const rect = anchor.getBoundingClientRect();
    const floor = Math.min(window.innerHeight, frame?.bottom ?? Infinity);
    const ceiling = Math.max(0, frame?.top ?? 0);
    const below = floor - rect.bottom - GAP - EDGE;
    const above = rect.top - ceiling - GAP - EDGE;
    const up = below < MIN_ROOM && above > below;
    const originX = frame?.left ?? 0;
    const originY = frame?.top ?? 0;
    const height = frame?.height ?? window.innerHeight;
    const next = {
      position: dialog ? 'absolute' : 'fixed',
      left: Math.round(rect.left - originX),
      width: Math.round(rect.width),
      maxHeight: Math.round(Math.max(120, Math.min(MAX_HEIGHT, up ? above : below))),
      ...(up
        ? { bottom: Math.round(height - (rect.top - originY) + GAP) }
        : { top: Math.round(rect.bottom - originY + GAP) }),
    };
    setHost(dialog ?? document.body);
    setBox((current) =>
      current &&
      Object.keys(next).every((key) => current[key] === next[key]) &&
      Object.keys(current).length === Object.keys(next).length
        ? current
        : next,
    );
  }, [anchorRef]);

  useLayoutEffect(() => {
    place();
    // Capture: also scrolling inside a modal / drawer body moves the field.
    const onScroll = (event) => {
      if (listRef.current?.contains(event.target)) return; // scrolling the list itself
      place();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
    };
  }, [place]);

  if (!box || !host) return null;
  return createPortal(
    // The combobox input keeps the focus (and the keyboard); pressing on the list or its
    // scrollbar must not blur it, or the list would close before the click lands.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <ul
      ref={listRef}
      className={clsx(styles.listbox, box.bottom !== undefined && styles.listboxUp, className)}
      style={box}
      onMouseDown={(event) => event.preventDefault()}
      {...rest}
    >
      {children}
    </ul>,
    host,
  );
};

export default FloatingList;
