import { useCallback, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { hasOrgPermission } from '@/constants/orgPermissions';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { useRowAction } from '@/features/platform/platformHooks';
import {
  applyClinicCodeErrors,
  CLINIC_FIELD_MAP,
  groupPermissionCatalogue,
  toClinicPayload,
  withClinicLocation,
} from '@/features/tenants/tenantHelpers';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { FILE_FOLDERS } from '@/constants/files';
import { fileService } from '@/services/fileService';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { noop } from '@/utils/helpers';
import { STATUS } from './organizationConstants';
import {
  clinicFormValues,
  roleInitialValues,
  toClinicUpdatePayload,
  toRolePayload,
  toUserPayload,
  USER_FIELD_MAP,
  userInitialValues,
  withImageId,
} from './organizationHelpers';
import { organizationService } from './organizationService';

const EMPTY = Object.freeze([]);
const flip = (status) => (status === STATUS.ACTIVE ? STATUS.INACTIVE : STATUS.ACTIVE);

/**
 * The id for a form's `image` field: uploads a newly picked file (shared file API) and returns
 * its id; an image that wasn't changed keeps its id and nothing is uploaded. An upload problem
 * is shown on the field.
 */
const resolveImageId = async (value, folder, helpers) => {
  try {
    return await fileService.resolveFileId(value, folder);
  } catch (error) {
    const appError = normalizeError(error);
    helpers.setFieldError('image', appError.message);
    throw { ...appError, fieldErrors: {} };
  }
};

/** What the signed-in user may do in their organization (UX only - the API enforces it). */
export const useOrgAccess = () => {
  const user = useSelector(selectCurrentUser);
  const can = useCallback((permission) => hasOrgPermission(user, permission), [user]);
  return { can, email: user?.email ?? null, organizationName: user?.organizationName ?? '' };
};

/** A list loaded once (and on `reload`): `rows` stay empty until the first answer. */
const useLoadedList = (fetcher) => {
  const api = useApi(fetcher);
  const { execute } = api;
  const reload = useCallback(() => execute().catch(noop), [execute]);
  useEffect(() => {
    reload();
  }, [reload]);
  return {
    rows: api.data ?? EMPTY,
    loading: api.loading || (!api.data && !api.error),
    error: api.error,
    reload,
  };
};

/** The permissions enabled for the organization, grouped into modules. */
export const useOrgPermissions = () => {
  const list = useLoadedList(organizationService.getPermissions);
  const groups = useMemo(() => groupPermissionCatalogue(list.rows), [list.rows]);
  return {
    catalogue: list.rows,
    groups,
    loading: list.loading,
    error: list.error,
    reload: list.reload,
  };
};

/* ------------------------------------------------------------------ roles */

/** Every role of the organization (defaults first), with delete for its own roles. */
export const useOrgRoles = () => {
  const toast = useToast();
  const list = useLoadedList(organizationService.listRoles);
  const { reload } = list;

  const deletion = useRowAction(
    useCallback(
      async (role) => {
        await organizationService.removeRole(role.id);
        toast.success('Role deleted', role.name);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to delete the role' },
  );

  return { roles: list.rows, loading: list.loading, error: list.error, reload, deletion };
};

/** Create a role (no `id`) or open one: loads it, and saves create / update. */
export const useOrgRoleEditor = (id, onSaved) => {
  const toast = useToast();
  const api = useApi(organizationService.getRole);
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
          ? await organizationService.updateRole(id, payload)
          : await organizationService.createRole(payload);
        toast.success(id ? 'Role updated' : 'Role created', payload.name);
        onSaved?.(response?.data);
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers);
        if (appError.code === 'role_name_taken')
          helpers.setFieldError('name', 'A role with this name already exists');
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

/* ---------------------------------------------------------------- clinics */

/** Clinics: list, add / edit dialog, activate-deactivate. */
export const useOrgClinics = () => {
  const toast = useToast();
  const list = useLoadedList(organizationService.listClinics);
  const { reload } = list;
  const formModal = useModal();
  const editing = formModal.data;
  const { close: closeForm } = formModal;

  const template = list.rows.find((clinic) => clinic.primary) ?? list.rows[0];
  const initialValues = useMemo(() => clinicFormValues(editing, template), [editing, template]);

  const submit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const imageId = await resolveImageId(values.image, FILE_FOLDERS.ORG_LOGOS, helpers);
        const body = await withClinicLocation(
          editing ? toClinicUpdatePayload(values) : toClinicPayload(values),
          values,
        );
        const payload = withImageId(body, imageId, editing);
        if (editing) await organizationService.updateClinic(editing.id, payload);
        else await organizationService.createClinic(payload);
        toast.success(editing ? 'Clinic updated' : 'Clinic added', values.clinicName.trim());
        closeForm();
        reload();
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers, {
          ...CLINIC_FIELD_MAP,
          imageId: 'image',
        });
        applyClinicCodeErrors(appError, helpers);
        if (appError.code === 'clinic_exists')
          helpers.setFieldError('clinicName', 'You already have a clinic with this name');
        toast.error(editing ? 'Unable to update clinic' : 'Unable to add clinic', appError.message);
      }
    },
    [editing, toast, closeForm, reload],
  );

  const statusChange = useRowAction(
    useCallback(
      async (clinic) => {
        const next = flip(clinic.status);
        await organizationService.updateClinicStatus(clinic.id, next);
        toast.success(
          next === STATUS.ACTIVE ? 'Clinic activated' : 'Clinic deactivated',
          clinic.name,
        );
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to change the clinic status' },
  );

  return {
    clinics: list.rows,
    loading: list.loading,
    error: list.error,
    reload,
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
  };
};

/* ------------------------------------------------------------------ users */

const USER_FILTERS = Object.freeze({ roleId: '', clinicId: '', status: '' });

/**
 * Users: server-driven list, add / edit dialog and activate-deactivate. `roles` (from
 * `useOrgRoles`) supply the chosen role's permissions when saving.
 */
export const useOrgUsers = (roles = EMPTY) => {
  const toast = useToast();
  const query = useListQuery({
    initialFilters: USER_FILTERS,
    initialSort: { field: 'name', order: 'asc' },
  });
  const { params } = query;
  const api = useApi(organizationService.listUsers);
  const { execute } = api;
  const reload = useCallback(() => execute(params).catch(noop), [execute, params]);
  useEffect(() => {
    reload();
  }, [reload]);

  const formModal = useModal();
  const editing = formModal.data;
  const { close: closeForm } = formModal;
  const initialValues = useMemo(() => userInitialValues(editing), [editing]);

  const submit = useCallback(
    async (values, helpers) => {
      helpers.setStatus(undefined);
      try {
        const role = roles.find((item) => item.id === values.roleId);
        const imageId = await resolveImageId(values.image, FILE_FOLDERS.USER_AVATARS, helpers);
        const payload = withImageId(
          toUserPayload(values, role?.effectivePermissions, editing),
          imageId,
          editing,
        );
        if (editing && Object.keys(payload).length === 0) {
          toast.info('No changes to save', editing.name);
          closeForm();
          return;
        }
        if (editing) await organizationService.updateUserAccess(editing.id, payload);
        else await organizationService.createUser(payload);
        toast.success(editing ? 'User updated' : 'User added', editing?.name ?? payload.fullName);
        closeForm();
        reload();
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers, USER_FIELD_MAP);
        if (appError.code === 'email_in_use')
          helpers.setFieldError('email', 'This email already has an account');
        toast.error(editing ? 'Unable to update user' : 'Unable to add user', appError.message);
      }
    },
    [roles, editing, toast, closeForm, reload],
  );

  const statusChange = useRowAction(
    useCallback(
      async (user) => {
        const next = flip(user.status);
        await organizationService.updateUserStatus(user.id, next);
        toast.success(next === STATUS.ACTIVE ? 'User activated' : 'User deactivated', user.name);
      },
      [toast],
    ),
    { onDone: reload, errorTitle: 'Unable to change the status' },
  );

  return {
    users: api.data ?? EMPTY,
    meta: api.meta,
    loading: api.loading || (!api.data && !api.error),
    error: api.error,
    reload,
    query,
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
  };
};
