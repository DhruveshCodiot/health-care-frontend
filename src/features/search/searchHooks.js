import { useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { CalendarPlus, FilePlus2, Stethoscope, UserPlus } from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES, buildPath } from '@/constants/routes';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { NAVIGATION, flattenNavigation } from '@/routes/navigationConfig';
import { filterNavigationByPermission, hasPermission } from '@/utils/permissions';
import { searchService } from './searchService';

const MIN_QUERY_LENGTH = 2;

const QUICK_ACTIONS = [
  {
    id: 'action-patient',
    title: 'Add patient',
    path: ROUTES.PATIENT_NEW,
    icon: UserPlus,
    permission: PERMISSIONS.PATIENTS_WRITE,
  },
  {
    id: 'action-appointment',
    title: 'New appointment',
    path: ROUTES.APPOINTMENT_NEW,
    icon: CalendarPlus,
    permission: PERMISSIONS.APPOINTMENTS_WRITE,
  },
  {
    id: 'action-doctor',
    title: 'Add doctor',
    path: ROUTES.DOCTOR_NEW,
    icon: Stethoscope,
    permission: PERMISSIONS.DOCTORS_WRITE,
  },
  {
    id: 'action-invoice',
    title: 'Create invoice',
    path: `${ROUTES.BILLING_INVOICES}?action=create`,
    icon: FilePlus2,
    permission: PERMISSIONS.BILLING_WRITE,
  },
];

/** Result groups returned by the API and how each record maps to a route. */
const ENTITY_GROUPS = [
  {
    key: 'patients',
    label: 'Patients',
    permission: PERMISSIONS.PATIENTS_READ,
    toPath: (id) => buildPath(ROUTES.PATIENT_DETAILS, { id }),
  },
  {
    key: 'doctors',
    label: 'Doctors',
    permission: PERMISSIONS.DOCTORS_READ,
    toPath: (id) => buildPath(ROUTES.DOCTOR_DETAILS, { id }),
  },
  {
    key: 'appointments',
    label: 'Appointments',
    permission: PERMISSIONS.APPOINTMENTS_READ,
    toPath: (id) => buildPath(ROUTES.APPOINTMENT_DETAILS, { id }),
  },
  {
    key: 'departments',
    label: 'Departments',
    permission: PERMISSIONS.DEPARTMENTS_READ,
    toPath: (id) => buildPath(ROUTES.DEPARTMENT_DETAILS, { id }),
  },
  {
    key: 'invoices',
    label: 'Invoices',
    permission: PERMISSIONS.BILLING_READ,
    toPath: (_, item) => `${ROUTES.BILLING_INVOICES}?search=${encodeURIComponent(item.title)}`,
  },
];

const matches = (query, ...values) => values.some((value) => value?.toLowerCase().includes(query));

/**
 * Command palette data: permission-filtered pages and actions (local) plus debounced
 * record search (API). Returns flat `items` (for keyboard navigation) and `groups`.
 */
export const useGlobalSearch = (query, open) => {
  const user = useSelector(selectCurrentUser);
  const debounced = useDebounce(query.trim(), APP_CONFIG.searchDebounceMs);
  const { data, loading, error, execute, reset } = useApi(searchService.globalSearch);

  useEffect(() => {
    if (!open) return;
    if (debounced.length < MIN_QUERY_LENGTH) {
      reset();
      return;
    }
    execute(debounced).catch(() => {});
  }, [debounced, open, execute, reset]);

  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    const pages = flattenNavigation(
      NAVIGATION.map((group) => ({
        ...group,
        items: filterNavigationByPermission(group.items, user),
      })),
    )
      .filter((page) => !term || matches(term, page.label, page.section))
      .slice(0, term ? 6 : 8)
      .map((page) => ({
        id: `page-${page.key}`,
        title: page.label,
        subtitle: page.section,
        path: page.path,
        icon: page.icon,
      }));

    const actions = QUICK_ACTIONS.filter((action) => hasPermission(user, action.permission)).filter(
      (action) => !term || matches(term, action.title),
    );

    const records =
      debounced.length >= MIN_QUERY_LENGTH && data
        ? ENTITY_GROUPS.filter((group) => hasPermission(user, group.permission))
            .map((group) => ({
              key: group.key,
              label: group.label,
              items: (data[group.key] ?? []).map((item) => ({
                ...item,
                id: `${group.key}-${item.id}`,
                path: group.toPath(item.id, item),
              })),
            }))
            .filter((group) => group.items.length > 0)
        : [];

    return [
      ...(actions.length ? [{ key: 'actions', label: 'Quick actions', items: actions }] : []),
      ...records,
      ...(pages.length ? [{ key: 'pages', label: 'Pages', items: pages }] : []),
    ];
  }, [query, debounced, data, user]);

  const items = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  return {
    groups,
    items,
    loading: loading || (query.trim().length >= MIN_QUERY_LENGTH && query.trim() !== debounced),
    error,
    minQueryLength: MIN_QUERY_LENGTH,
  };
};
