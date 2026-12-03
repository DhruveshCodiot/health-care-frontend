import { NavLink } from '@/routes/workspaceNavigation';
import clsx from 'clsx';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { filterNavigationByPermission } from '@/utils/permissions';
import { SETTINGS_TABS } from '../settingsConstants';
import styles from './Settings.module.css';

/** Route-based tabs shared by every settings page. */
const SettingsNav = () => {
  const user = useSelector(selectCurrentUser);
  // same rules as the sidebar: `permission`, plus `platformOnly` / `platformPermission`
  const tabs = filterNavigationByPermission(SETTINGS_TABS, user);

  return (
    <nav className={styles.nav} aria-label="Settings sections">
      <ul className={styles.navList}>
        {tabs.map(({ key, label, path, icon: Icon, end }) => (
          <li key={key}>
            <NavLink
              to={path}
              end={end}
              className={({ isActive }) => clsx(styles.navLink, isActive && styles.navLinkActive)}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default SettingsNav;
