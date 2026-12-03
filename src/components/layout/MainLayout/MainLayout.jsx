import { Suspense, lazy } from 'react';
import { useSelector } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import BackgroundMesh from '@/components/effects/BackgroundMesh';
import { PageLoader } from '@/components/common/Spinner';
import { selectAppearance, selectSidebarCollapsed } from '@/app/slices/uiSlice';
import { DESIGNS, LAYOUTS } from '@/config/theme.config';
import { BREAKPOINTS, useMediaQuery } from '@/hooks/useMediaQuery';
import Breadcrumb from '../Breadcrumb';
import CustomizerDrawer from '../Customizer';
import Footer from '../Footer';
import Header from '../Header';
import SessionTimeoutWatcher from '../SessionTimeout';
import Sidebar from '../Sidebar';
import TopNav from '../TopNav';
import styles from './MainLayout.module.css';

const CommandPalette = lazy(() => import('@/features/search/components/CommandPalette'));

/**
 * Authenticated app shell: sidebar (or top nav) + header + breadcrumb + routed page + footer.
 * Each page renders inside its own error boundary (reset on navigation) and Suspense.
 */
const MainLayout = () => {
  const collapsed = useSelector(selectSidebarCollapsed);
  const { layout, design } = useSelector(selectAppearance);
  const animatePages = design !== DESIGNS.CLASSIC;
  const isTablet = useMediaQuery(BREAKPOINTS.tablet);
  const { pathname } = useLocation();
  // Top-nav applies on desktop; tablet/mobile always use the sidebar drawer.
  const topNav = layout === LAYOUTS.TOP_NAV && !isTablet;

  return (
    <div className={clsx(styles.layout, topNav ? styles.topNav : collapsed && styles.collapsed)}>
      {design === DESIGNS.GLASS && <BackgroundMesh />}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {!topNav && <Sidebar />}
      <div className={styles.main}>
        <Header />
        {topNav && <TopNav />}
        <main id="main-content" className={styles.content} tabIndex={-1}>
          <Breadcrumb />
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<PageLoader />}>
              {/* Keyed by path so each page plays the entrance (Studio / Glass). */}
              <div key={pathname} className={clsx(styles.page, animatePages && styles.pageEnter)}>
                <Outlet />
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
        <Footer />
      </div>
      <Suspense fallback={null}>
        <CommandPalette />
      </Suspense>
      <CustomizerDrawer />
      <SessionTimeoutWatcher />
    </div>
  );
};

export default MainLayout;
