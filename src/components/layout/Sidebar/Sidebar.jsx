import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { NavLink } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { ChevronDown, LogOut, X } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import { APP_CONFIG } from '@/config/app.config';
import { DESIGNS } from '@/config/theme.config';
import { ROLE_LABELS } from '@/constants/roles';
import { ROUTES } from '@/constants/routes';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { useAuth } from '@/hooks/useAuth';
import { useDesign } from '@/hooks/useDesign';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { BREAKPOINTS, useMediaQuery } from '@/hooks/useMediaQuery';
import { NAVIGATION } from '@/routes/navigationConfig';
import { stripWorkspace } from '@/routes/workspace';
import {
  selectMobileSidebarOpen,
  selectSidebarCollapsed,
  setMobileSidebarOpen,
} from '@/app/slices/uiSlice';
import { filterNavigationByPermission } from '@/utils/permissions';
import { getFullName } from '@/utils/helpers';
import styles from './Sidebar.module.css';

const isPathActive = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

/**
 * Studio / Glass: one highlight pill that glides to the active menu item instead of each item
 * painting its own background. Re-measures when the route, sidebar width or open sections
 * change. The first placement is instant; later moves animate (see `.indicator` CSS).
 */
const useSlidingIndicator = (enabled, deps) => {
  const navRef = useRef(null);
  const indicatorRef = useRef(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!enabled || !nav || !indicator) return undefined;

    // Item the user just clicked: the pill heads there at once, even while the router is still
    // loading the next page (the route effect re-runs and confirms the target when it lands).
    let pending = null;

    const place = () => {
      const target =
        (pending && nav.contains(pending) ? pending : null) ??
        nav.querySelector(`.${styles.subActive}`) ??
        nav.querySelector(`.${styles.active}`);
      if (!target) {
        indicator.style.opacity = '0';
        return;
      }
      const navBox = nav.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      const left = box.left - navBox.left + nav.scrollLeft;
      const top = box.top - navBox.top + nav.scrollTop;
      indicator.style.transform = `translate(${left}px, ${top}px)`;
      indicator.style.width = `${box.width}px`;
      indicator.style.height = `${box.height}px`;
      indicator.style.opacity = '1';
    };

    place();
    // Enable the glide only after the first, instant placement.
    const frame = requestAnimationFrame(() => {
      indicator.dataset.ready = 'true';
    });
    const resize = new ResizeObserver(place);
    resize.observe(nav);
    const mutations = new MutationObserver(place);
    mutations.observe(nav, { childList: true, subtree: true });
    const handleClick = (event) => {
      const link = event.target.closest?.('a[href]');
      if (!link || !nav.contains(link) || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      pending = link;
      place();
    };
    nav.addEventListener('click', handleClick);
    return () => {
      nav.removeEventListener('click', handleClick);
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  return { navRef, indicatorRef };
};

const NavGroup = ({ item, collapsed, pathname }) => {
  const active = isPathActive(pathname, item.path);
  const [open, setOpen] = useState(active);
  const Icon = item.icon;

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  if (collapsed) {
    return (
      <li>
        <NavLink
          to={item.path}
          className={clsx(styles.link, active && styles.active)}
          title={item.label}
        >
          <Icon size={20} aria-hidden="true" />
          <span className="sr-only">{item.label}</span>
        </NavLink>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        className={clsx(styles.link, active && styles.activeParent)}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <Icon size={20} aria-hidden="true" />
        <span className={styles.label}>{item.label}</span>
        <ChevronDown
          size={16}
          className={clsx(styles.chevron, open && styles.chevronOpen)}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul className={styles.subList}>
          {item.children.map((child) => (
            <li key={child.key}>
              <NavLink
                to={child.path}
                end={child.end}
                className={({ isActive }) => clsx(styles.subLink, isActive && styles.subActive)}
              >
                {child.label}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

const Sidebar = () => {
  const dispatch = useDispatch();
  const pathname = stripWorkspace(useLocation().pathname);
  const user = useSelector(selectCurrentUser);
  const collapsedPreference = useSelector(selectSidebarCollapsed);
  const mobileOpen = useSelector(selectMobileSidebarOpen);
  const isTablet = useMediaQuery(BREAKPOINTS.tablet);
  const { logout } = useAuth();
  const [closedSections, setClosedSections] = useLocalStorage('hms.sidebar.closedSections', []);
  const sliding = useDesign() !== DESIGNS.CLASSIC;
  const toggleSection = (section) =>
    setClosedSections((current) =>
      current.includes(section)
        ? current.filter((name) => name !== section)
        : [...current, section],
    );

  // On tablet/mobile the sidebar is an off-canvas drawer and always shows labels.
  const collapsed = collapsedPreference && !isTablet;
  const sections = useMemo(
    () =>
      NAVIGATION.map((group) => ({
        ...group,
        items: filterNavigationByPermission(group.items, user),
      })).filter((group) => group.items.length > 0),
    [user],
  );

  const { navRef, indicatorRef } = useSlidingIndicator(sliding, [
    pathname,
    collapsed,
    closedSections,
    sections,
  ]);

  const closeMobile = () => dispatch(setMobileSidebarOpen(false));

  useEffect(() => {
    dispatch(setMobileSidebarOpen(false));
  }, [pathname, dispatch]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (event) => event.key === 'Escape' && dispatch(setMobileSidebarOpen(false));
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, dispatch]);

  return (
    <>
      {isTablet && mobileOpen && (
        <div className={styles.backdrop} onClick={closeMobile} aria-hidden="true" />
      )}
      <aside
        id="app-sidebar"
        className={clsx(
          styles.sidebar,
          collapsed && styles.collapsed,
          mobileOpen && styles.mobileOpen,
        )}
        aria-label="Main navigation"
      >
        <div className={styles.brand}>
          <NavLink
            to={ROUTES.DASHBOARD}
            className={styles.logo}
            aria-label={`${APP_CONFIG.name} home`}
          >
            <img src="/assets/logo.svg" alt="" width={36} height={36} />
            {!collapsed && (
              <span className={styles.brandText}>
                <strong>{APP_CONFIG.shortName}</strong>
                <small>{APP_CONFIG.hospitalName}</small>
              </span>
            )}
          </NavLink>
          {isTablet && (
            <button
              type="button"
              className={styles.close}
              onClick={closeMobile}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {user && (
          <div className={clsx(styles.profile, collapsed && styles.profileCollapsed)}>
            <Avatar
              name={getFullName(user)}
              src={user.avatar}
              size={collapsed ? 'sm' : 'md'}
              status="online"
            />
            {!collapsed && (
              <div className={styles.profileText}>
                <strong>{getFullName(user)}</strong>
                <span>{user.platformRole?.name ?? ROLE_LABELS[user.role] ?? user.role}</span>
              </div>
            )}
          </div>
        )}

        <nav ref={navRef} className={clsx(styles.nav, sliding && styles.withIndicator)}>
          {sliding && <span ref={indicatorRef} className={styles.indicator} aria-hidden="true" />}
          {sections.map((group) => {
            const listId = `nav-section-${group.section.toLowerCase()}`;
            const sectionOpen =
              collapsed || !group.collapsible || !closedSections.includes(group.section);
            return (
              <div key={group.section} className={styles.section}>
                {collapsed ? (
                  <hr className={styles.sectionDivider} />
                ) : group.collapsible ? (
                  <button
                    type="button"
                    className={clsx(styles.sectionTitle, styles.sectionToggle)}
                    onClick={() => toggleSection(group.section)}
                    aria-expanded={sectionOpen}
                    aria-controls={listId}
                  >
                    {group.section}
                    <ChevronDown
                      size={14}
                      className={clsx(styles.chevron, sectionOpen && styles.chevronOpen)}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <p className={styles.sectionTitle}>{group.section}</p>
                )}
                {sectionOpen && (
                  <ul id={listId} className={styles.list}>
                    {group.items.map((item) =>
                      item.children ? (
                        <NavGroup
                          key={item.key}
                          item={item}
                          collapsed={collapsed}
                          pathname={pathname}
                        />
                      ) : (
                        <li key={item.key}>
                          <NavLink
                            to={item.path}
                            className={({ isActive }) =>
                              clsx(styles.link, isActive && styles.active)
                            }
                            title={collapsed ? item.label : undefined}
                          >
                            <item.icon size={20} aria-hidden="true" />
                            <span className={collapsed ? 'sr-only' : styles.label}>
                              {item.label}
                            </span>
                          </NavLink>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        <div className={styles.footer}>
          <button
            type="button"
            className={clsx(styles.link, styles.logout)}
            onClick={logout}
            title={collapsed ? 'Logout' : undefined}
          >
            <LogOut size={20} aria-hidden="true" />
            <span className={collapsed ? 'sr-only' : styles.label}>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
