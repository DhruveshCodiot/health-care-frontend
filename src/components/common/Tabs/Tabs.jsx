import { useId, useRef } from 'react';
import clsx from 'clsx';
import styles from './Tabs.module.css';

/**
 * Accessible tab list (arrow-key navigation). Render the active panel yourself and
 * wrap it with `<TabPanel>` for correct ARIA wiring.
 *
 * Set `withPanels={false}` when the tabs act as a filter with no `<TabPanel>`s.
 *
 * @param {{ tabs: Array<{ key: string, label: string, count?: number, icon?: any }>, active: string, onChange: (key: string) => void, variant?: 'underline'|'pills', label?: string }} props
 */
const Tabs = ({
  tabs,
  active,
  onChange,
  variant = 'underline',
  label = 'Tabs',
  idPrefix,
  withPanels = true,
  className,
}) => {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;
  const listRef = useRef(null);

  const handleKeyDown = (event) => {
    const index = tabs.findIndex((tab) => tab.key === active);
    let next = null;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    onChange(tabs[next].key);
    listRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      className={clsx(styles.tabs, styles[variant], className)}
    >
      {tabs.map(({ key, label: tabLabel, count, icon: Icon }) => {
        const selected = key === active;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${prefix}-tab-${key}`}
            aria-selected={selected}
            aria-controls={withPanels ? `${prefix}-panel-${key}` : undefined}
            tabIndex={selected ? 0 : -1}
            className={clsx(styles.tab, selected && styles.active)}
            onClick={() => onChange(key)}
            onKeyDown={handleKeyDown}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            {tabLabel}
            {count !== undefined && <span className={styles.count}>{count}</span>}
          </button>
        );
      })}
    </div>
  );
};

export const TabPanel = ({ idPrefix, tabKey, children, className }) => (
  <div
    role="tabpanel"
    id={`${idPrefix}-panel-${tabKey}`}
    aria-labelledby={`${idPrefix}-tab-${tabKey}`}
    className={className}
  >
    {children}
  </div>
);

export default Tabs;
