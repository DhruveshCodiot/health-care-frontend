import { useDispatch } from 'react-redux';
import { Link } from '@/routes/workspaceNavigation';
import { CalendarPlus, Search, UserPlus } from 'lucide-react';
import { setCommandPaletteOpen } from '@/app/slices/uiSlice';
import Card from '@/components/common/Card';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { usePermission } from '@/hooks/usePermission';
import styles from './FrontDesk.module.css';

/** Reception shortcuts: register, book and search (opens the command palette). */
const QuickActions = () => {
  const dispatch = useDispatch();
  const { can } = usePermission();

  const content = (Icon, title, description) => (
    <>
      <span className={styles.actionIcon} aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className={styles.stack}>
        <span className={styles.strong}>{title}</span>
        <span className={styles.muted}>{description}</span>
      </span>
    </>
  );

  return (
    <Card title="Quick Actions">
      <div className={styles.actions}>
        {can(PERMISSIONS.PATIENTS_WRITE) && (
          <Link to={ROUTES.PATIENT_NEW} className={styles.action}>
            {content(UserPlus, 'Register patient', 'New patient record')}
          </Link>
        )}
        {can(PERMISSIONS.APPOINTMENTS_WRITE) && (
          <Link to={ROUTES.APPOINTMENT_NEW} className={styles.action}>
            {content(CalendarPlus, 'Book appointment', 'Schedule a visit')}
          </Link>
        )}
        <button
          type="button"
          className={styles.action}
          onClick={() => dispatch(setCommandPaletteOpen(true))}
        >
          {content(Search, 'Search', 'Patients, doctors, pages')}
          <kbd className={styles.kbd}>Ctrl K</kbd>
        </button>
      </div>
    </Card>
  );
};

export default QuickActions;
