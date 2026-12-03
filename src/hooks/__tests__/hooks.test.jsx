import { act, renderHook, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createAppStore } from '@/app/store';
import { ROLE_PERMISSIONS, ROLES } from '@/constants/roles';
import { PERMISSIONS } from '@/constants/permissions';
import { useApi } from '../useApi';
import { useDebounce } from '../useDebounce';
import { usePermission } from '../usePermission';
import { useAuth } from '../useAuth';
import { createAuthState } from '@/test/testUtils';
import { MOCK_PASSWORD } from '@/mocks/auth/authMock';

const withStore = (store) => {
  const StoreWrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
  return StoreWrapper;
};

describe('useApi', () => {
  it('exposes data, meta and loading for a successful call', async () => {
    const apiFn = vi.fn().mockResolvedValue({ data: [{ id: 1 }], meta: { total: 1 } });
    const { result } = renderHook(() => useApi(apiFn, { immediate: true, params: { page: 1 } }));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiFn).toHaveBeenCalledWith({ page: 1 });
    expect(result.current.data).toEqual([{ id: 1 }]);
    expect(result.current.meta).toEqual({ total: 1 });
    expect(result.current.error).toBeNull();
  });

  it('normalises errors and never exposes raw server output', async () => {
    const apiFn = vi.fn().mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { message: 'NullPointerException at line 42' } },
    });
    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await expect(result.current.execute()).rejects.toMatchObject({ status: 500 });
    });
    expect(result.current.error.message).toBe(
      'The server encountered a problem. Please try again shortly.',
    );
    expect(result.current.error.message).not.toMatch(/NullPointer/);
  });

  it('ignores stale responses from earlier calls', async () => {
    let resolveFirst;
    const apiFn = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce({ data: 'second' });
    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      result.current.execute();
      await result.current.execute();
    });
    await act(async () => resolveFirst({ data: 'first' }));
    expect(result.current.data).toBe('second');
  });

  it('reset clears state', async () => {
    const apiFn = vi.fn().mockResolvedValue({ data: 'value' });
    const { result } = renderHook(() => useApi(apiFn, { immediate: true }));
    await waitFor(() => expect(result.current.data).toBe('value'));
    act(() => result.current.reset());
    expect(result.current.data).toBeNull();
  });
});

describe('useDebounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('only updates after the delay', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'a' },
    });
    rerender({ value: 'ab' });
    rerender({ value: 'abc' });
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('abc');
  });
});

describe('usePermission', () => {
  it('grants everything to admins', () => {
    const store = createAppStore({ auth: createAuthState(ROLES.ADMIN) });
    const { result } = renderHook(() => usePermission(), { wrapper: withStore(store) });
    expect(result.current.can(PERMISSIONS.BILLING_DELETE)).toBe(true);
    expect(result.current.role).toBe(ROLES.ADMIN);
  });

  it('restricts other roles to their permission set', () => {
    const store = createAppStore({ auth: createAuthState(ROLES.RECEPTIONIST) });
    const { result } = renderHook(() => usePermission(), { wrapper: withStore(store) });
    expect(result.current.can(PERMISSIONS.PATIENTS_WRITE)).toBe(true);
    expect(result.current.can(PERMISSIONS.BILLING_WRITE)).toBe(false);
    expect(result.current.canAny([PERMISSIONS.BILLING_WRITE, PERMISSIONS.BILLING_READ])).toBe(true);
    expect(result.current.permissions).toEqual(ROLE_PERMISSIONS[ROLES.RECEPTIONIST]);
  });

  it('denies everything when signed out', () => {
    const store = createAppStore({ auth: createAuthState(null) });
    const { result } = renderHook(() => usePermission(), { wrapper: withStore(store) });
    expect(result.current.can(PERMISSIONS.DASHBOARD_READ)).toBe(false);
  });
});

describe('useAuth', () => {
  it('signs in with password, then authenticator code', async () => {
    const store = createAppStore({ auth: createAuthState(null) });
    const { result } = renderHook(() => useAuth(), { wrapper: withStore(store) });

    await act(async () => {
      await result.current.login({
        email: 'frontdesk@riverbend.test',
        password: MOCK_PASSWORD,
      });
    });
    expect(result.current.sessionState).toBe('mfa_pending');
    expect(result.current.isAuthenticated).toBe(false);

    await act(async () => {
      await result.current.verifyMfa({ code: '123456' });
    });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user.role).toBe(ROLES.RECEPTIONIST);
    expect(result.current.organization.name).toBe('Riverbend Physical Therapy');
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch(/csrf|session/i);
  });

  it('rejects bad credentials with the generic API error', async () => {
    const store = createAppStore({ auth: createAuthState(null) });
    const { result } = renderHook(() => useAuth(), { wrapper: withStore(store) });

    await act(async () => {
      await expect(
        result.current.login({ email: 'owner@riverbend.test', password: 'wrong-password' }),
      ).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' });
    });
    expect(result.current.sessionState).toBeNull();
  });

  it('logout clears the session and cached data', async () => {
    const store = createAppStore({ auth: createAuthState(ROLES.ADMIN) });
    const { result } = renderHook(() => useAuth(), { wrapper: withStore(store) });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.sessionState).toBeNull();
    expect(store.getState().patients.items).toEqual([]);
  });
});
