import { useDispatch, useSelector } from 'react-redux';
import { Link } from '@/routes/workspaceNavigation';
import {
  Layers,
  LayoutTemplate,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  selectAppearance,
  selectMobileSidebarOpen,
  selectSidebarCollapsed,
  selectTheme,
  setCommandPaletteOpen,
  setCustomizerOpen,
  setAppearance,
  setMobileSidebarOpen,
  toggleSidebar,
  toggleTheme,
} from '@/app/slices/uiSlice';
import { APP_CONFIG } from '@/config/app.config';
import { DESIGNS, LAYOUTS } from '@/config/theme.config';
import { ROUTES } from '@/constants/routes';
import { BREAKPOINTS, useMediaQuery } from '@/hooks/useMediaQuery';
import NotificationDropdown from './NotificationDropdown';
import UserMenu from './UserMenu';
import styles from './Header.module.css';

const DESIGN_ICONS = {
  [DESIGNS.STUDIO]: Sparkles,
  [DESIGNS.GLASS]: Layers,
  [DESIGNS.CLASSIC]: LayoutTemplate,
};
const DESIGN_LABELS = {
  [DESIGNS.STUDIO]: 'Studio',
  [DESIGNS.GLASS]: 'Glass',
  [DESIGNS.CLASSIC]: 'Classic',
};

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

const Header = () => {
  const dispatch = useDispatch();
  const theme = useSelector(selectTheme);
  const collapsed = useSelector(selectSidebarCollapsed);
  const mobileOpen = useSelector(selectMobileSidebarOpen);
  const { layout, design } = useSelector(selectAppearance);
  // One click moves to the next design: Studio -> Glass -> Classic -> Studio.
  const designOrder = Object.values(DESIGNS);
  const nextDesign = designOrder[(designOrder.indexOf(design) + 1) % designOrder.length];
  const NextDesignIcon = DESIGN_ICONS[nextDesign];
  const isTablet = useMediaQuery(BREAKPOINTS.tablet);
  // In the top-nav layout the sidebar only exists as the mobile/tablet drawer.
  const topNav = layout === LAYOUTS.TOP_NAV && !isTablet;

  const handleMenu = () =>
    isTablet ? dispatch(setMobileSidebarOpen(!mobileOpen)) : dispatch(toggleSidebar());

  const MenuIcon = isTablet ? Menu : collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        {topNav ? (
          <Link
            to={ROUTES.DASHBOARD}
            className={styles.brand}
            aria-label={`${APP_CONFIG.name} home`}
          >
            <img src="/assets/logo.svg" alt="" width={34} height={34} />
            <span>{APP_CONFIG.shortName}</span>
          </Link>
        ) : (
          <button
            type="button"
            className={styles.iconButton}
            onClick={handleMenu}
            aria-label={
              isTablet ? 'Open navigation' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
            aria-controls="app-sidebar"
            aria-expanded={isTablet ? mobileOpen : !collapsed}
          >
            <MenuIcon size={20} />
          </button>
        )}

        <button
          type="button"
          className={styles.search}
          onClick={() => dispatch(setCommandPaletteOpen(true))}
          aria-label="Search patients, doctors, pages (Ctrl+K)"
        >
          <Search size={17} aria-hidden="true" />
          <span className={styles.searchText}>Search patients, doctors, invoices…</span>
          <kbd className={styles.kbd}>{isMac ? '⌘' : 'Ctrl'} K</kbd>
        </button>
      </div>

      <div className={styles.right}>
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => dispatch(setAppearance({ design: nextDesign }))}
          aria-label={`Switch to ${DESIGN_LABELS[nextDesign]} design`}
          title={`${DESIGN_LABELS[nextDesign]} design`}
        >
          <NextDesignIcon size={20} />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => dispatch(toggleTheme())}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => dispatch(setCustomizerOpen(true))}
          aria-label="Customize appearance"
          title="Customize"
        >
          <Palette size={20} />
        </button>
        <NotificationDropdown />
        <span className={styles.divider} aria-hidden="true" />
        <UserMenu />
      </div>
    </header>
  );
};

export default Header;
