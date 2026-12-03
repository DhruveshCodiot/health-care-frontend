import { ROUTES } from '@/constants/routes';
import { Navigate } from '@/routes/workspaceNavigation';

/**
 * `/admin/templates/forms` is the address of the Forms tab on the Templates page (and the
 * "Forms" breadcrumb above the form builder).
 */
const FormsRedirectPage = () => <Navigate to={`${ROUTES.ORG_TEMPLATES}?tab=forms`} replace />;

export default FormsRedirectPage;
