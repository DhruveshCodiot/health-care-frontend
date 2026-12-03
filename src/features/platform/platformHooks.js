import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { FILE_FOLDERS } from '@/constants/files';
import { hasPlatformPermission } from '@/constants/platformPermissions';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { withImageId } from '@/features/organization/organizationHelpers';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { fileService } from '@/services/fileService';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { noop } from '@/utils/helpers';
import { STATUS } from './platformConstants';
import {
  roleInitialValues,
  STAFF_FIELD_MAP,
  staffInitialValues,
  toRolePayload,
  toStaffPayload,
} from './platformHelpers';
import { platformService } from './platformService';

const EMPTY = Object.freeze([]);
const flip = (status) => (status === STATUS.ACTIVE ? STATUS.INACTIVE : STATUS.ACTIVE);

/** Uploads a newly picked staff photo and returns its id; an unchanged photo keeps its id. */
const resolveStaffImageId = async (value, helpers) => {
  try {
    return await fileService.resolveFileId(value, FILE_FOLDERS.USER_AVATARS);
  } catch (error) {
    const appError = normalizeError(error);
    helpers.setFieldError('image', appError.message);
    throw { ...appError, fieldErrors: {} };
  }
};

/**
 * What the signed-in platform user may do (UX only - the API enforces it too).
 * Super admins can do everything; only they can give out the Super Admin role.
 */
export const usePlatformAccess = () => {
  const user = useSelector(selectCurrentUser);
  const can = useCallback((permission) => hasPlatformPermission(user, permission), [user]);
  return {
    can,
    role: user?.platformRole ?? null,
    restricted: Array.isArray(user?.platformPermissions),
    isSuperAdmin: Boolean(user?.isSuperAdmin),
    email: user?.email ?? null,
  };
};

/** Server-driven list state shared by the roles and staff screens. */
export const useList = (fetcher, { initialFilters, initialSort }) => {
  const query = useListQuery({ initialFilters, initialSort });
  const { params } = query;
  const api = useApi(fetcher, { initialData: EMPTY });
  const { execute } = api;
  const load = useCallback(() => execute(params).catch(noop), [execute, params]);
  useEffect(() => {
    load();
  }, [load]);
  return {
    rows: api.data ?? EMPTY,
    meta: api.meta,
    loading: api.loading || (!api.meta && !api.error),
    error: api.error,
    reload: load,
    query,
  };
};

/**
 * A confirm dialog bound to a row and an async action (`run(row)`); closes and calls
 * `onDone` on success, toasts on failure.
 */
export const useRowAction = (run, { onDone, errorTitle }) => {
  const toast = useToast();
  const modal = useModal();
  const [busy, setBusy] = useState(false);
  const target = modal.data;
  const { close } = modal;
  const confirm = useCallback(async () => {
    if (!target) return;
    setBusy(true);
    try {
      await run(target);
      close();
      onDone?.();
    } catch (error) {
      toast.error(errorTitle, normalizeError(error).message);
      close();
    } finally {
      setBusy(false);
    }
  }, [target, run, close, onDone, toast, errorTitle]);
  return { isOpen: modal.isOpen, target, busy, open: modal.open, close, confirm };
};

/* ------------------------------------------------------------------ roles */

const ROLE_FILTERS = Object.freeze({ status: '' });

/** Roles list: search / status filter / sort / pagination, activate-deactivate and delete. */
export const useRoleDirectory = () => {
  const toast = useToast();
  const list = useList(platformService.listRoles, {
    initialFilters: ROLE_FILTERS,
    initialSort: { field: 'createdAt', order: 'asc' },
  });
  const { reload } = list;

  const statusChange = useRowAction(
    useCallback(
      async (role) => {
        const next = flip(role.status);
        await platformService.updateRoleStatus(role.id, next);
        toast.success(next === STATUS.ACTIVE ? 'Role activated' : 'Role deactivated', role.name);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to change the role status' },
  );

  const deletion = useRowAction(
    useCallback(
      async (role) => {
        await platformService.removeRole(role.id);
        toast.success('Role deleted', role.name);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to delete the role' },
  );

  return { ...list, roles: list.rows, statusChange, deletion };
};

/** Every role (for filters and the staff role picker). */
export const useRoleOptions = () => {
  const { data, loading, execute } = useApi(platformService.listRoles, { initialData: EMPTY });
  useEffect(() => {
    execute({ limit: 200, sortBy: 'name', sortOrder: 'asc' }).catch(noop);
  }, [execute]);
  const roles = data ?? EMPTY;
  return useMemo(
    () => ({
      roles,
      loading,
      filterOptions: roles.map((role) => ({ value: role.id, label: role.name })),
    }),
    [roles, loading],
  );
};

/**
 * Create a role (no `id`) or open one: loads it, and saves create / update.
 * `onSaved(role)` receives the API's role.
 */
export const useRoleEditor = (id, onSaved) => {
  const toast = useToast();
  const api = useApi(platformService.getRole);
  const { execute } = api;
  useEffect(() => {
    if (id) execute(id).catch(noop);
  }, [id, execute]);

  const role = id ? api.data : null;
  const initialValues = useMemo(() => roleInitialValues(role), [role]);

  const submit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const payload = toRolePayload(values);
        const response = id
          ? await platformService.updateRole(id, payload)
          : await platformService.createRole(payload);
        let saved = response?.data;
        // Status has its own call (a new role starts active).
        if (saved && values.status && values.status !== saved.status) {
          saved = (await platformService.updateRoleStatus(saved.id, values.status))?.data ?? saved;
        }
        toast.success(id ? 'Role updated' : 'Role created', payload.name);
        onSaved?.(saved);
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        toast.error(
          id ? 'Unable to update the role' : 'Unable to create the role',
          appError.message,
        );
      }
    },
    [id, toast, onSaved],
  );

  return {
    role,
    initialValues,
    loading: Boolean(id) && (api.loading || (!api.data && !api.error)),
    error: api.error,
    notFound: api.error?.status === 404,
    reload: useCallback(() => execute(id).catch(noop), [execute, id]),
    submit,
  };
};

/* ------------------------------------------------------------------ staff */

const STAFF_FILTERS = Object.freeze({ roleId: '', status: '' });

/** Headcount KPIs. */
export const useStaffStats = () => {
  const { data, loading, error, execute } = useApi(platformService.getStaffStats, {
    immediate: true,
  });
  return {
    stats: data,
    loading: loading && !data,
    error,
    reload: useCallback(() => execute().catch(noop), [execute]),
  };
};

/** Platform staff: list, stats, add / edit modal, activate-deactivate and delete. */
export const usePlatformStaff = () => {
  const toast = useToast();
  const list = useList(platformService.listStaff, {
    initialFilters: STAFF_FILTERS,
    initialSort: { field: 'name', order: 'asc' },
  });
  const stats = useStaffStats();
  const formModal = useModal();

  const { reload } = list;
  const { reload: reloadStats } = stats;
  const refresh = useCallback(() => {
    reload();
    reloadStats();
  }, [reload, reloadStats]);

  const editing = formModal.data;
  const initialValues = useMemo(() => staffInitialValues(editing), [editing]);
  const { close: closeForm } = formModal;
  const submit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        // A newly picked photo is uploaded first (shared file API); `imageId` is only sent
        // when the photo changed (new upload, or removed = null).
        const imageId = await resolveStaffImageId(values.image, helpers);
        const payload = withImageId(toStaffPayload(values, editing), imageId, editing);
        if (editing && Object.keys(payload).length === 0) {
          toast.info('No changes to save', editing.name);
          closeForm();
          return;
        }
        if (editing) await platformService.updateStaff(editing.id, payload);
        else await platformService.createStaff(payload);
        toast.success(
          editing ? 'Staff member updated' : 'Staff member added',
          payload.fullName ?? editing.name,
        );
        closeForm();
        refresh();
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers, STAFF_FIELD_MAP);
        toast.error(
          editing ? 'Unable to update staff member' : 'Unable to add staff member',
          appError.message,
        );
      }
    },
    [editing, toast, closeForm, refresh],
  );

  const statusChange = useRowAction(
    useCallback(
      async (member) => {
        const next = flip(member.status);
        await platformService.updateStaffStatus(member.id, next);
        toast.success(
          next === STATUS.ACTIVE ? 'Staff member activated' : 'Staff member deactivated',
          member.name,
        );
      },
      [toast],
    ),
    { onDone: refresh, errorTitle: 'Unable to change the status' },
  );

  const deletion = useRowAction(
    useCallback(
      async (member) => {
        await platformService.removeStaff(member.id);
        toast.success('Staff member deleted', member.name);
      },
      [toast],
    ),
    { onDone: refresh, errorTitle: 'Unable to delete staff member' },
  );

  return {
    ...list,
    staff: list.rows,
    stats,
    form: {
      isOpen: formModal.isOpen,
      editing,
      initialValues,
      openCreate: () => formModal.open(null),
      openEdit: formModal.open,
      close: closeForm,
      submit,
    },
    statusChange,
    deletion,
  };
};

/* -------------------------------------------------------------- dashboard */

/** Tenant dashboard data with refresh and "updated at". */
export const useTenantDashboard = () => {
  const api = useApi(platformService.getDashboard, { immediate: true });
  const { execute } = api;
  return {
    data: api.data,
    loading: api.loading && !api.data,
    refreshing: api.loading && Boolean(api.data),
    error: api.error,
    lastUpdated: api.data?.generatedAt ?? null,
    reload: useCallback(() => execute().catch(noop), [execute]),
  };
};
