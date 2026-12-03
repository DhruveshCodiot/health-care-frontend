import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { normalizeError } from '@/utils/error';

export const REQUEST_STATUS = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
});

const DEFAULT_META = { page: 1, limit: 10, total: 0, totalPages: 0 };

/**
 * Builds a Redux slice + thunks for a standard REST resource, so feature slices do not
 * repeat list / details / create / update / delete boilerplate.
 *
 * Thunks reject with a normalised AppError, so `dispatch(thunk()).unwrap()` in a hook
 * throws `{ status, code, message, fieldErrors }`.
 *
 * @param {{ name: string, service: ReturnType<import('@/services/crudService').createCrudService>, extraReducers?: Function, reducers?: object }} options
 */
export const createCrudSlice = ({ name, service, reducers = {}, extraReducers }) => {
  const wrap =
    (fn) =>
    async (arg, { rejectWithValue }) => {
      try {
        return await fn(arg);
      } catch (error) {
        return rejectWithValue(normalizeError(error));
      }
    };

  const fetchList = createAsyncThunk(
    `${name}/fetchList`,
    wrap((params = {}) => service.list(params)),
  );
  const fetchById = createAsyncThunk(
    `${name}/fetchById`,
    wrap((id) => service.getById(id)),
  );
  const createItem = createAsyncThunk(
    `${name}/create`,
    wrap((payload) => service.create(payload)),
  );
  const updateItem = createAsyncThunk(
    `${name}/update`,
    wrap(({ id, payload }) => service.update(id, payload)),
  );
  const deleteItem = createAsyncThunk(
    `${name}/delete`,
    wrap(async (id) => {
      await service.remove(id);
      return { data: { id } };
    }),
  );

  const initialState = {
    items: [],
    meta: DEFAULT_META,
    listStatus: REQUEST_STATUS.IDLE,
    listError: null,
    listRequestId: null,
    lastParams: {},
    selected: null,
    selectedStatus: REQUEST_STATUS.IDLE,
    selectedError: null,
    mutationStatus: REQUEST_STATUS.IDLE,
    mutationError: null,
  };

  const replaceItem = (state, item) => {
    const index = state.items.findIndex((existing) => existing.id === item.id);
    if (index >= 0) state.items[index] = item;
    if (state.selected?.id === item.id) state.selected = item;
  };

  const mutationPending = (state) => {
    state.mutationStatus = REQUEST_STATUS.LOADING;
    state.mutationError = null;
  };
  const mutationRejected = (state, action) => {
    state.mutationStatus = REQUEST_STATUS.FAILED;
    state.mutationError = action.payload ?? normalizeError(action.error);
  };

  const slice = createSlice({
    name,
    initialState,
    reducers: {
      clearSelected(state) {
        state.selected = null;
        state.selectedStatus = REQUEST_STATUS.IDLE;
        state.selectedError = null;
      },
      resetMutation(state) {
        state.mutationStatus = REQUEST_STATUS.IDLE;
        state.mutationError = null;
      },
      ...reducers,
    },
    extraReducers: (builder) => {
      builder
        .addCase(fetchList.pending, (state, action) => {
          state.listStatus = REQUEST_STATUS.LOADING;
          state.listError = null;
          state.listRequestId = action.meta.requestId;
          state.lastParams = action.meta.arg ?? {};
        })
        .addCase(fetchList.fulfilled, (state, action) => {
          if (state.listRequestId !== action.meta.requestId) return;
          state.listStatus = REQUEST_STATUS.SUCCEEDED;
          state.items = action.payload?.data ?? [];
          state.meta = { ...DEFAULT_META, ...action.payload?.meta };
        })
        .addCase(fetchList.rejected, (state, action) => {
          if (state.listRequestId !== action.meta.requestId) return;
          state.listStatus = REQUEST_STATUS.FAILED;
          state.listError = action.payload ?? normalizeError(action.error);
        })

        .addCase(fetchById.pending, (state, action) => {
          state.selectedStatus = REQUEST_STATUS.LOADING;
          state.selectedError = null;
          if (state.selected?.id !== action.meta.arg) state.selected = null;
        })
        .addCase(fetchById.fulfilled, (state, action) => {
          state.selectedStatus = REQUEST_STATUS.SUCCEEDED;
          state.selected = action.payload?.data ?? null;
        })
        .addCase(fetchById.rejected, (state, action) => {
          state.selectedStatus = REQUEST_STATUS.FAILED;
          state.selectedError = action.payload ?? normalizeError(action.error);
        })

        .addCase(createItem.pending, mutationPending)
        .addCase(createItem.fulfilled, (state, action) => {
          state.mutationStatus = REQUEST_STATUS.SUCCEEDED;
          const item = action.payload?.data;
          if (item) {
            state.items.unshift(item);
            state.meta.total += 1;
          }
        })
        .addCase(createItem.rejected, mutationRejected)

        .addCase(updateItem.pending, mutationPending)
        .addCase(updateItem.fulfilled, (state, action) => {
          state.mutationStatus = REQUEST_STATUS.SUCCEEDED;
          if (action.payload?.data) replaceItem(state, action.payload.data);
        })
        .addCase(updateItem.rejected, mutationRejected)

        .addCase(deleteItem.pending, mutationPending)
        .addCase(deleteItem.fulfilled, (state, action) => {
          state.mutationStatus = REQUEST_STATUS.SUCCEEDED;
          const { id } = action.payload.data;
          state.items = state.items.filter((item) => item.id !== id);
          state.meta.total = Math.max(0, state.meta.total - 1);
          if (state.selected?.id === id) state.selected = null;
        })
        .addCase(deleteItem.rejected, mutationRejected);

      extraReducers?.(builder);
    },
  });

  const selectState = (state) => state[name];

  return {
    reducer: slice.reducer,
    actions: slice.actions,
    thunks: { fetchList, fetchById, createItem, updateItem, deleteItem },
    selectors: {
      selectState,
      selectItems: (state) => selectState(state).items,
      selectMeta: (state) => selectState(state).meta,
      selectSelected: (state) => selectState(state).selected,
    },
  };
};
