import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import clsx from 'clsx';
import { CornerDownLeft, FileText, Search } from 'lucide-react';
import { useDialog } from '@/components/common/Modal';
import Spinner from '@/components/common/Spinner';
import { selectCommandPaletteOpen, setCommandPaletteOpen } from '@/app/slices/uiSlice';
import { useGlobalSearch } from '../searchHooks';
import styles from './CommandPalette.module.css';

/** Global search / command palette. Toggle with Ctrl+K (⌘K on macOS). */
const CommandPalette = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const open = useSelector(selectCommandPaletteOpen);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();

  const close = useCallback(() => dispatch(setCommandPaletteOpen(false)), [dispatch]);
  const containerRef = useDialog({ open, onClose: close });
  const { groups, items, loading, error, minQueryLength } = useGlobalSearch(query, open);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        dispatch(setCommandPaletteOpen(!open));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch, open]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => setActiveIndex(0), [query, items.length]);

  const indexById = useMemo(() => new Map(items.map((item, index) => [item.id, index])), [items]);

  const select = useCallback(
    (item) => {
      if (!item) return;
      close();
      navigate(item.path);
    },
    [close, navigate],
  );

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (items.length ? (index + 1) % items.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (items.length ? (index - 1 + items.length) % items.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      select(items[activeIndex]);
    }
  };

  useEffect(() => {
    document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, listId]);

  if (!open) return null;

  const showHint = query.trim().length > 0 && query.trim().length < minQueryLength;

  return createPortal(
    <div className={styles.overlay}>
      <div className={styles.backdrop} onClick={close} aria-hidden="true" />
      <div
        ref={containerRef}
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label="Search"
      >
        <div className={styles.inputRow}>
          <Search size={18} className={styles.searchIcon} aria-hidden="true" />
          <input
            className={styles.input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search patients, doctors, appointments, invoices, pages…"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items.length ? `${listId}-${activeIndex}` : undefined}
            aria-autocomplete="list"
            data-autofocus
          />
          {loading && <Spinner size="sm" label="Searching" />}
          <kbd className={styles.kbd}>Esc</kbd>
        </div>

        <div id={listId} role="listbox" aria-label="Search results" className={styles.results}>
          {groups.map((group) => (
            <div key={group.key} role="group" aria-label={group.label} className={styles.group}>
              <p className={styles.groupLabel}>{group.label}</p>
              {group.items.map((item) => {
                const index = indexById.get(item.id);
                const Icon = item.icon ?? FileText;
                return (
                  <div
                    key={item.id}
                    id={`${listId}-${index}`}
                    role="option"
                    tabIndex={-1}
                    aria-selected={index === activeIndex}
                    className={clsx(styles.option, index === activeIndex && styles.active)}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => select(item)}
                    onKeyDown={(event) => event.key === 'Enter' && select(item)}
                  >
                    <span className={styles.optionIcon} aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <span className={styles.optionText}>
                      <span className={styles.optionTitle}>{item.title}</span>
                      {item.subtitle && (
                        <span className={styles.optionSubtitle}>{item.subtitle}</span>
                      )}
                    </span>
                    {index === activeIndex && (
                      <CornerDownLeft size={14} className={styles.enter} aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {showHint && (
            <p className={styles.message}>
              Type at least {minQueryLength} characters to search records.
            </p>
          )}
          {error && <p className={styles.message}>{error.message}</p>}
          {!loading && !showHint && query.trim() && items.length === 0 && (
            <p className={styles.message}>No results for “{query.trim()}”.</p>
          )}
        </div>

        <footer className={styles.footer}>
          <span>
            <kbd className={styles.kbd}>↑</kbd> <kbd className={styles.kbd}>↓</kbd> navigate
          </span>
          <span>
            <kbd className={styles.kbd}>Enter</kbd> open
          </span>
          <span>
            <kbd className={styles.kbd}>Ctrl K</kbd> toggle
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default CommandPalette;
