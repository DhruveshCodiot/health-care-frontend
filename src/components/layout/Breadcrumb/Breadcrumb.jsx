import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from '@/routes/workspaceNavigation';
import { ChevronRight, Home } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { getBreadcrumbs } from '@/routes/routeConfig';
import { stripWorkspace } from '@/routes/workspace';
import styles from './Breadcrumb.module.css';

/** Breadcrumb trail derived from the current URL (minus the workspace) and route config. */
const Breadcrumb = () => {
  const { pathname } = useLocation();
  const crumbs = useMemo(() => getBreadcrumbs(stripWorkspace(pathname)), [pathname]);

  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
      <ol>
        <li>
          <Link to={ROUTES.DASHBOARD} className={styles.home} aria-label="Dashboard">
            <Home size={14} />
          </Link>
        </li>
        {crumbs
          .filter((crumb) => crumb.path !== ROUTES.DASHBOARD)
          .map((crumb, index, list) => {
            const isLast = index === list.length - 1;
            return (
              <li key={crumb.path}>
                <ChevronRight size={14} className={styles.separator} aria-hidden="true" />
                {isLast ? (
                  <span aria-current="page" className={styles.current}>
                    {crumb.label}
                  </span>
                ) : (
                  <Link to={crumb.path}>{crumb.label}</Link>
                )}
              </li>
            );
          })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
