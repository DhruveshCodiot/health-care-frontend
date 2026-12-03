import { useCallback, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { useClickOutside } from '@/hooks/useClickOutside';
import styles from './DropdownMenu.module.css';

/**
 * Accessible menu button.
 *
 * @param {{
 *   trigger: (props: { open: boolean, toggle: () => void, triggerProps: object }) => import('react').ReactNode,
 *   items?: Array<{ key: string, label: string, icon?: any, onClick?: () => void, danger?: boolean, divider?: boolean, disabled?: boolean }>,
 *   align?: 'left'|'right', width?: number, header?: import('react').ReactNode, children?: (close: () => void) => import('react').ReactNode
 * }} props
 *
 * Use `items` for action menus or `children(close)` for custom panels (e.g. notifications).
 */
const DropdownMenu = ({
  trigger,
  items,
  align = 'right',
  width = 220,
  header,
  label = 'Menu',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((value) => !value), []);
  useClickOutside(containerRef, close, open);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      close();
      containerRef.current?.querySelector('[aria-haspopup]')?.focus();
      return;
    }
    if (!items || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const nodes = [
      ...(menuRef.current?.querySelectorAll('[role="menuitem"]:not(:disabled)') ?? []),
    ];
    const index = nodes.indexOf(document.activeElement);
    const next =
      event.key === 'ArrowDown'
        ? (index + 1) % nodes.length
        : (index - 1 + nodes.length) % nodes.length;
    nodes[next]?.focus();
  };

  const triggerProps = {
    'aria-haspopup': items ? 'menu' : 'dialog',
    'aria-expanded': open,
    'aria-controls': open ? menuId : undefined,
    onClick: toggle,
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div ref={containerRef} className={styles.container} onKeyDown={handleKeyDown}>
      {trigger({ open, toggle, triggerProps })}
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role={items ? 'menu' : 'dialog'}
          aria-label={label}
          className={clsx(styles.menu, styles[align])}
          style={{ width }}
        >
          {header && <div className={styles.header}>{header}</div>}
          {items?.map((item) =>
            item.divider ? (
              <div key={item.key} className={styles.divider} role="separator" />
            ) : (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={clsx(styles.item, item.danger && styles.danger)}
                onClick={() => {
                  close();
                  item.onClick?.();
                }}
              >
                {item.icon && <item.icon size={16} aria-hidden="true" />}
                {item.label}
              </button>
            ),
          )}
          {children?.(close)}
        </div>
      )}
    </div>
  );
};

export default DropdownMenu;
