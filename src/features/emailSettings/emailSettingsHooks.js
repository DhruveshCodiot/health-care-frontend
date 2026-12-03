import { useCallback, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';
import { noop } from '@/utils/helpers';
import { emailSettingsService } from './emailSettingsService';

/**
 * Loads one scope's e-mail settings (`'platform'`, or `'tenant'` + `tenantId`) and saves /
 * tests them. `save` keeps the returned settings as the new state.
 */
export const useEmailSettings = (scope, tenantId) => {
  const api = useApi(emailSettingsService.get);
  const { execute, setData } = api;
  const load = useCallback(() => execute(scope, tenantId).catch(noop), [execute, scope, tenantId]);

  useEffect(() => {
    load();
  }, [load]);

  const saveApi = useApi(emailSettingsService.update);
  const { execute: executeSave } = saveApi;
  const save = useCallback(
    async (payload) => {
      const response = await executeSave(scope, tenantId, payload);
      if (response?.data) setData(response.data);
      return response;
    },
    [executeSave, scope, tenantId, setData],
  );

  const sendTest = useCallback(
    (request) => emailSettingsService.sendTest(scope, tenantId, request),
    [scope, tenantId],
  );

  return {
    settings: api.data,
    loading: api.loading || (!api.data && !api.error),
    error: api.error,
    reload: load,
    save,
    saving: saveApi.loading,
    sendTest,
  };
};
