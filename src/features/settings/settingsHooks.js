import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { userUpdated } from '@/features/auth/authSlice';
import { fetchDevices, selectDevicesState, signOutDevice } from '@/features/auth/devicesSlice';
import { useApi } from '@/hooks/useApi';
import { normalizeError } from '@/utils/error';
import { settingsService } from './settingsService';
import { toProfilePayload } from './settingsUtils';

/** Run a mutation and rethrow failures as a normalised AppError. */
const mutate = async (request) => {
  try {
    return await request();
  } catch (error) {
    throw normalizeError(error);
  }
};

/** Organisation-wide settings. `save` resolves with the updated settings. */
export const useHospitalSettings = () => {
  const { data, loading, error, execute, setData } = useApi(settingsService.getSettings, {
    immediate: true,
  });
  const reload = useCallback(() => execute().catch(() => {}), [execute]);

  const save = useCallback(
    async (payload) => {
      const response = await mutate(() => settingsService.updateSettings(payload));
      setData(response.data);
      return response.data;
    },
    [setData],
  );

  return { settings: data, loading: loading && !data, error, reload, save };
};

/**
 * The signed-in user's profile. Saving also updates `auth.user`, so the header avatar and name
 * change immediately.
 */
export const useProfile = () => {
  const dispatch = useDispatch();
  const { data, loading, error, execute, setData } = useApi(settingsService.getProfile, {
    immediate: true,
  });
  const reload = useCallback(() => execute().catch(() => {}), [execute]);

  const save = useCallback(
    async (values) => {
      const payload = await toProfilePayload(values);
      const response = await mutate(() => settingsService.updateProfile(payload));
      setData(response.data);
      dispatch(userUpdated(response.data));
      return response.data;
    },
    [dispatch, setData],
  );

  return { profile: data, loading: loading && !data, error, reload, save };
};

export const useNotificationPreferences = () => {
  const { data, loading, error, execute, setData } = useApi(
    settingsService.getNotificationPreferences,
    {
      immediate: true,
    },
  );
  const reload = useCallback(() => execute().catch(() => {}), [execute]);

  const save = useCallback(
    async (preferences) => {
      const response = await mutate(() =>
        settingsService.updateNotificationPreferences(preferences),
      );
      setData(response.data);
      return response.data;
    },
    [setData],
  );

  return { preferences: data, loading: loading && !data, error, reload, save };
};

/**
 * Signed-in devices from the auth API (kept in the `devices` slice, which is also filled
 * right after sign-in). Refreshed on every visit; `revoke` throws an AppError on failure.
 */
export const useActiveSessions = () => {
  const dispatch = useDispatch();
  const { items, status, error } = useSelector(selectDevicesState);
  const reload = useCallback(() => dispatch(fetchDevices()), [dispatch]);
  const revoke = useCallback(
    (sessionId) => dispatch(signOutDevice(sessionId)).unwrap(),
    [dispatch],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    sessions: items,
    loading: (status === 'idle' || status === 'loading') && items.length === 0,
    error: status === 'failed' ? error : null,
    reload,
    revoke,
  };
};

export const useChangePassword = () =>
  useCallback(
    ({ currentPassword, newPassword }) =>
      mutate(() => settingsService.changePassword({ currentPassword, newPassword })),
    [],
  );

/** Temporary object URL for previewing a selected File; revoked automatically. */
export const useObjectUrl = (file) => {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!(file instanceof Blob) || typeof URL.createObjectURL !== 'function') {
      setUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
};
