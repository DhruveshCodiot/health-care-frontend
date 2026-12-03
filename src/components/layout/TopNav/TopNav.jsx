import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { NavLink } from '@/routes/workspaceNavigation';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import DropdownMenu from '@/components/common/Dropdown';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { NAVIGATION } from '@/routes/navigationConfig';
import { stripWorkspace } from '@/routes/workspace';
import { filterNavigationByPermission } from '@/utils/permissions';
import styles from './TopNav.module.css';

const isPathActive = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

/** Flatten a section's items (and nested children) into menu entries. */
const toMenuItems = (items, navigate) =>
  items.flatMap((item) =>
    item.children
      ? item.children.map((child) => ({
          key: child.key,
          label:
            child.label === 'Overview' || child.label === 'General'
              ? item.label
              : `${item.label} · ${child.label}`,
          icon: item.icon,
          onClick: () => navigate(child.path),
        }))
      : [{ key: item.key, label: item.label, icon: item.icon, onClick: () => navigate(item.path) }],
  );

/**
 * Horizontal navigation used by the "Top Nav" layout on desktop. Sections with one page
 * render as a link; larger sections render as a dropdown. Permission-filtered like the sidebar.
 */
const TopNav = () => {
  const user = useSelector(selectCurrentUser);
  const pathname = stripWorkspace(useLocation().pathname);
  const navigate = useNavigate();

  const sections = useMemo(
    () =>
      NAVIGATION.map((group) => ({
        ...group,
        items: filterNavigationByPermission(group.items, user),
      })).filter((group) => group.items.length > 0),
    [user],
  );

  return (
    <nav className={styles.topNav} aria-label="Main navigation">
      <ul className={styles.list}>
        {sections.map((group) => {
          const [single] = group.items;
          if (group.items.length === 1 && !single.children) {
            return (
              <li key={group.section}>
                <NavLink
                  to={single.path}
                  className={({ isActive }) => clsx(styles.link, isActive && styles.active)}
                >
                  <single.icon size={17} aria-hidden="true" />
                  {single.label}
                </NavLink>
              </li>
            );
          }
          const active = group.items.some((item) => isPathActive(pathname, item.path));
          return (
            <li key={group.section}>
              <DropdownMenu
                label={group.section}
                align="left"
                width={230}
                items={toMenuItems(group.items, navigate)}
                trigger={({ triggerProps, open }) => (
                  <button
                    type="button"
                    className={clsx(styles.link, active && styles.active)}
                    {...triggerProps}
                  >
                    {group.section}
                    <ChevronDown
                      size={15}
                      className={clsx(styles.chevron, open && styles.chevronOpen)}
                      aria-hidden="true"
                    />
                  </button>
                )}
              />
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default TopNav;
