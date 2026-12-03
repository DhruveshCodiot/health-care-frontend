import { useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { REQUEST_STATUS } from '@/app/createCrudSlice';

/**
 * Binds a `createCrudSlice()` bundle to React. Feature hooks wrap this and rename
 * fields for their domain (e.g. `usePatients` exposes `patients`, `fetchPatients`).
 *
 * Mutations return `unwrap()`-ed promises, so callers can `await` and `catch` an AppError.
 */
export const useCrud = (bundle) => {
  const dispatch = useDispatch();
  const state = useSelector(bundle.selectors.selectState);
  const { fetchList, fetchById, createItem, updateItem, deleteItem } = bundle.thunks;
  const { clearSelected, resetMutation } = bundle.actions;

  const actions = useMemo(
    () => ({
      fetchList: (params) => dispatch(fetchList(params)),
      fetchById: (id) => dispatch(fetchById(id)),
      create: (payload) => dispatch(createItem(payload)).unwrap(),
      update: (id, payload) => dispatch(updateItem({ id, payload })).unwrap(),
      remove: (id) => dispatch(deleteItem(id)).unwrap(),
      clearSelected: () => dispatch(clearSelected()),
      resetMutation: () => dispatch(resetMutation()),
    }),
    [
      dispatch,
      fetchList,
      fetchById,
      createItem,
      updateItem,
      deleteItem,
      clearSelected,
      resetMutation,
    ],
  );

  const refresh = useCallback(
    () => dispatch(fetchList(state.lastParams)),
    [dispatch, fetchList, state.lastParams],
  );

  return {
    items: state.items,
    meta: state.meta,
    selected: state.selected,
    listLoading: state.listStatus === REQUEST_STATUS.LOADING,
    listLoaded: state.listStatus === REQUEST_STATUS.SUCCEEDED,
    listError: state.listError,
    selectedLoading: state.selectedStatus === REQUEST_STATUS.LOADING,
    selectedError: state.selectedError,
    mutating: state.mutationStatus === REQUEST_STATUS.LOADING,
    mutationError: state.mutationError,
    refresh,
    ...actions,
  };
};
