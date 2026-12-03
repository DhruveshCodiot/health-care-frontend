import { useSelector } from 'react-redux';
import { useNavigate } from '@/routes/useWorkspaceNavigate';
import { Bell, ChevronDown, KeyRound, LogOut, Settings, User } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import DropdownMenu from '@/components/common/Dropdown';
import { ROLE_LABELS } from '@/constants/roles';
import { ROUTES } from '@/constants/routes';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { useAuth } from '@/hooks/useAuth';
import { getFullName } from '@/utils/helpers';
import styles from './Header.module.css';

const UserMenu = () => {
  const user = useSelector(selectCurrentUser);
  const navigate = useNavigate();
  const { logout } = useAuth();
  const name = getFullName(user);

  const items = [
    {
      key: 'profile',
      label: 'My Profile',
      icon: User,
      onClick: () => navigate(ROUTES.SETTINGS_PROFILE),
    },
    {
      key: 'settings',
      label: 'Account Settings',
      icon: Settings,
      onClick: () => navigate(ROUTES.SETTINGS),
    },
    {
      key: 'password',
      label: 'Change Password',
      icon: KeyRound,
      onClick: () => navigate(ROUTES.SETTINGS_SECURITY),
    },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: Bell,
      onClick: () => navigate(ROUTES.SETTINGS_NOTIFICATIONS),
    },
    { key: 'divider', divider: true },
    { key: 'logout', label: 'Logout', icon: LogOut, danger: true, onClick: logout },
  ];

  return (
    <DropdownMenu
      label="Account"
      width={240}
      items={items}
      header={
        <div className={styles.menuHeader}>
          <strong>{name}</strong>
          <span>{user?.email}</span>
        </div>
      }
      trigger={({ triggerProps }) => (
        <button
          type="button"
          className={styles.userButton}
          aria-label="Account menu"
          {...triggerProps}
        >
          <Avatar name={name} src={user?.avatar} size="sm" />
          <span className={styles.userText}>
            <strong>{name}</strong>
            <span>{user?.platformRole?.name ?? ROLE_LABELS[user?.role] ?? user?.role}</span>
          </span>
          <ChevronDown size={16} className={styles.userChevron} aria-hidden="true" />
        </button>
      )}
    />
  );
};

export default UserMenu;
