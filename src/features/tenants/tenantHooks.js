import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { useListQuery } from '@/hooks/useListQuery';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { applyApiErrorsToForm, normalizeError } from '@/utils/error';
import { noop } from '@/utils/helpers';
import { TENANT_STATUS } from './tenantConstants';
import {
  CLINIC_FIELD_MAP,
  groupPermissionCatalogue,
  TENANT_FIELD_MAP,
  applyClinicCodeErrors,
  toClinicPayload,
  withClinicLocation,
  workspaceFormatError,
  workspaceUrl,
} from './tenantHelpers';
import { tenantService } from './tenantService';

const EMPTY = Object.freeze([]);
const INITIAL_FILTERS = Object.freeze({ status: '' });

/** Tenant KPIs (total / active / invited / suspended / clinics). */
export const useTenantStats = () => {
  const { data, loading, error, execute } = useApi(tenantService.getStats, { immediate: true });
  return {
    stats: data,
    loading: loading && !data,
    error,
    reload: useCallback(() => execute().catch(noop), [execute]),
  };
};

/** Tenants list screen: server-driven search / filter / sort / pagination + suspend / reactivate. */
export const useTenantDirectory = () => {
  const toast = useToast();
  const query = useListQuery({
    initialFilters: INITIAL_FILTERS,
    initialSort: { field: 'createdAt', order: 'desc' },
  });
  const { params } = query;
  const listApi = useApi(tenantService.list, { initialData: EMPTY });
  const statusApi = useApi(tenantService.updateStatus);
  const stats = useTenantStats();
  const statusModal = useModal();

  const { execute: fetchList } = listApi;
  const load = useCallback(() => fetchList(params).catch(noop), [fetchList, params]);
  useEffect(() => {
    load();
  }, [load]);

  const target = statusModal.data;
  const { execute: updateStatus } = statusApi;
  const { close: closeStatus } = statusModal;
  const { reload: reloadStats } = stats;
  const confirmStatus = useCallback(async () => {
    if (!target) return;
    const next =
      target.status === TENANT_STATUS.SUSPENDED ? TENANT_STATUS.ACTIVE : TENANT_STATUS.SUSPENDED;
    try {
      await updateStatus(target.id, next);
      toast.success(
        next === TENANT_STATUS.SUSPENDED ? 'Tenant suspended' : 'Tenant reactivated',
        `${target.organizationName} (${target.workspace})`,
      );
      closeStatus();
      load();
      reloadStats();
    } catch (error) {
      toast.error('Unable to change tenant status', normalizeError(error).message);
    }
  }, [target, updateStatus, toast, closeStatus, load, reloadStats]);

  const copyWorkspaceLink = useCallback(
    async (tenant) => {
      const link = workspaceUrl(tenant.workspace);
      try {
        await navigator.clipboard.writeText(link);
        toast.success('Workspace link copied', link);
      } catch {
        toast.info('Workspace link', link);
      }
    },
    [toast],
  );

  return {
    tenants: listApi.data ?? EMPTY,
    meta: listApi.meta,
    loading: listApi.loading || (!listApi.meta && !listApi.error),
    error: listApi.error,
    reload: load,
    query,
    stats,
    copyWorkspaceLink,
    statusChange: {
      isOpen: statusModal.isOpen,
      target,
      saving: statusApi.loading,
      open: statusModal.open,
      close: closeStatus,
      confirm: confirmStatus,
    },
  };
};

/**
 * Live "is this workspace name free?" check (debounced). Format problems are reported locally
 * without a request; the API answers uniqueness.
 *
 * @returns {{ state: 'idle'|'invalid'|'checking'|'available'|'taken'|'error', message?: string }}
 */
export const useWorkspaceAvailability = (workspace, { delay = 400 } = {}) => {
  const [result, setResult] = useState({ state: 'idle' });
  const requestRef = useRef(0);

  useEffect(() => {
    const value = (workspace ?? '').trim();
    if (!value) {
      setResult({ state: 'idle' });
      return undefined;
    }
    const formatError = workspaceFormatError(value);
    if (formatError) {
      setResult({ state: 'invalid', message: formatError });
      return undefined;
    }
    const requestId = ++requestRef.current;
    setResult({ state: 'checking' });
    const timer = setTimeout(async () => {
      try {
        const response = await tenantService.checkWorkspace(value);
        if (requestId !== requestRef.current) return;
        const { available, reason } = response?.data ?? {};
        setResult(
          available
            ? { state: 'available' }
            : { state: 'taken', message: reason ?? 'This workspace name is already taken' },
        );
      } catch {
        if (requestId === requestRef.current) setResult({ state: 'error' });
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [workspace, delay]);

  return result;
};

/** Create tenant: maps nested API field errors (`organization.workspace`) onto form fields. */
export const useCreateTenant = () => {
  const toast = useToast();
  const createApi = useApi(tenantService.create);
  const { execute } = createApi;

  const submit = useCallback(
    async (payload, helpers) => {
      helpers.setStatus(undefined);
      try {
        const response = await execute(payload);
        return response?.data ?? null;
      } catch (error) {
        const appError = applyApiErrorsToForm(error, helpers, TENANT_FIELD_MAP);
        applyClinicCodeErrors(appError, helpers);
        if (appError.code === 'organization_exists')
          helpers.setFieldError('workspace', 'This workspace name is already taken');
        if (appError.code === 'email_in_use')
          helpers.setFieldError('adminEmail', 'This email already has an account');
        toast.error('Unable to create tenant', appError.message);
        return null;
      }
    },
    [execute, toast],
  );

  return { submit, creating: createApi.loading };
};

/** The roles every new organization starts with (for the create preview). */
export const useRoleTemplates = () => {
  const { data, loading } = useApi(tenantService.getRoleTemplates, {
    immediate: true,
    initialData: EMPTY,
  });
  return { templates: data ?? EMPTY, loading };
};

// ---------- Details ----------

/** One tenant (overview, counts, enabled permissions); `setTenant` applies saved changes. */
export const useTenantDetails = (id) => {
  const api = useApi(tenantService.getById);
  const { execute, setData } = api;
  const load = useCallback(() => execute(id).catch(noop), [execute, id]);
  useEffect(() => {
    load();
  }, [load]);
  return {
    tenant: api.data,
    loading: api.loading || (!api.data && !api.error),
    error: api.error,
    notFound: api.error?.status === 404,
    reload: load,
    setTenant: setData,
  };
};

/** The tenant's clinics (primary first); only loaded when `enabled` (clinics.view). */
export const useTenantClinicList = (tenantId, { enabled = true } = {}) => {
  const api = useApi(tenantService.listClinics, { initialData: EMPTY });
  const { execute } = api;
  const load = useCallback(
    () => (tenantId && enabled ? execute(tenantId).catch(noop) : undefined),
    [execute, tenantId, enabled],
  );
  useEffect(() => {
    load();
  }, [load]);
  return {
    clinics: api.data ?? EMPTY,
    loading: api.loading,
    error: api.error,
    reload: load,
  };
};

const USER_FILTERS = Object.freeze({ status: '', clinicId: '' });

/** The tenant's users: server-driven search / filters / sort / pagination. */
export const useTenantUsers = (tenantId) => {
  const query = useListQuery({
    initialFilters: USER_FILTERS,
    initialSort: { field: 'name', order: 'asc' },
  });
  const { params } = query;
  const api = useApi(tenantService.listUsers, { initialData: EMPTY });
  const { execute } = api;
  const load = useCallback(
    () => (tenantId ? execute(tenantId, params).catch(noop) : undefined),
    [execute, tenantId, params],
  );
  useEffect(() => {
    load();
  }, [load]);
  return {
    users: api.data ?? EMPTY,
    meta: api.meta,
    loading: api.loading || (!api.meta && !api.error),
    error: api.error,
    reload: load,
    query,
  };
};

/** The organization permission catalogue, grouped into modules (loaded when `enabled`). */
export const usePermissionCatalogue = ({ enabled = true } = {}) => {
  const api = useApi(tenantService.getPermissionCatalogue, { initialData: EMPTY });
  const { execute } = api;
  const load = useCallback(() => (enabled ? execute().catch(noop) : undefined), [execute, enabled]);
  useEffect(() => {
    load();
  }, [load]);
  const catalogue = api.data ?? EMPTY;
  const groups = useMemo(() => groupPermissionCatalogue(catalogue), [catalogue]);
  return { catalogue, groups, loading: api.loading, error: api.error, reload: load };
};

const sameSet = (a, b) => a.size === b.size && [...a].every((item) => b.has(item));

/**
 * Editable module access = the tenant's enabled feature permissions: a local draft, dirty
 * tracking, save and discard. Administration permissions (`alwaysEnabled`) stay on.
 */
export const useTenantPermissions = (tenant, catalogue, onSaved) => {
  const toast = useToast();
  const featureKeys = useMemo(
    () => catalogue.filter((item) => !item.alwaysEnabled).map((item) => item.key),
    [catalogue],
  );
  const saved = useMemo(
    () => new Set((tenant?.enabledPermissions ?? []).filter((key) => featureKeys.includes(key))),
    [tenant?.enabledPermissions, featureKeys],
  );
  const [draft, setDraft] = useState(saved);
  const saveApi = useApi(tenantService.updatePermissions);

  // Reset the draft whenever a different / freshly saved tenant arrives.
  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const dirty = !sameSet(saved, draft);
  const setMany = useCallback(
    (keys, on) =>
      setDraft((current) => {
        const next = new Set(current);
        keys.forEach((key) => (on ? next.add(key) : next.delete(key)));
        return next;
      }),
    [],
  );
  const toggle = useCallback((key, on) => setMany([key], on), [setMany]);
  const discard = useCallback(() => setDraft(saved), [saved]);

  const { execute } = saveApi;
  const save = useCallback(async () => {
    if (!tenant) return;
    try {
      const response = await execute(tenant.id, [...draft]);
      toast.success('Module access updated', tenant.organizationName);
      onSaved?.({
        ...tenant,
        enabledPermissions: response?.data?.enabledPermissions ?? tenant.enabledPermissions,
      });
    } catch (error) {
      toast.error('Unable to update module access', normalizeError(error).message);
    }
  }, [tenant, execute, draft, toast, onSaved]);

  return { draft, dirty, toggle, setMany, discard, save, saving: saveApi.loading };
};

/**
 * Clinic management for a tenant: add a clinic (up to the limit) and change the limit.
 * `onTenantChange(updatedTenant)` receives the organization after a limit change;
 * `onClinicsChange()` reloads the list (and counts) after a clinic is added.
 */
export const useTenantClinics = (tenant, { onTenantChange, onClinicsChange } = {}) => {
  const toast = useToast();
  const addModal = useModal();
  const limitModal = useModal();
  const atLimit = Boolean(tenant) && tenant.clinicCount >= tenant.clinicLimit;

  const addClinic = async (values, helpers) => {
    helpers.setStatus(undefined);
    try {
      const payload = await withClinicLocation(toClinicPayload(values), values);
      await tenantService.addClinic(tenant.id, payload);
      toast.success('Clinic added', values.clinicName.trim());
      addModal.close();
      onClinicsChange?.();
    } catch (error) {
      const appError = applyApiErrorsToForm(error, helpers, CLINIC_FIELD_MAP);
      applyClinicCodeErrors(appError, helpers);
      if (appError.code === 'clinic_exists')
        helpers.setFieldError(
          'clinicName',
          'This organization already has a clinic with this name',
        );
      toast.error('Unable to add clinic', appError.message);
    }
  };

  const updateLimit = async ({ clinicLimit }, helpers) => {
    helpers.setStatus(undefined);
    try {
      const response = await tenantService.updateClinicLimit(tenant.id, Number(clinicLimit));
      onTenantChange?.(response?.data);
      toast.success('Clinic limit updated', `${tenant.organizationName} · ${clinicLimit} allowed`);
      limitModal.close();
    } catch (error) {
      const appError = applyApiErrorsToForm(error, helpers);
      toast.error('Unable to update the clinic limit', appError.message);
    }
  };

  return { atLimit, addModal, limitModal, addClinic, updateLimit };
};
