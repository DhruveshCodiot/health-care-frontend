import { createSlice, nanoid } from '@reduxjs/toolkit';

/** Global toast queue. Toasts are app-wide, so this is legitimately global state. */
const MAX_TOASTS = 5;

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: { toasts: [] },
  reducers: {
    addToast: {
      reducer(state, action) {
        state.toasts.push(action.payload);
        if (state.toasts.length > MAX_TOASTS) state.toasts.shift();
      },
      /** @param {{ type?: 'success'|'error'|'warning'|'info', title: string, message?: string, duration?: number }} toast */
      prepare(toast) {
        return { payload: { id: nanoid(), type: 'info', ...toast } };
      },
    },
    removeToast(state, action) {
      state.toasts = state.toasts.filter((toast) => toast.id !== action.payload);
    },
    clearToasts(state) {
      state.toasts = [];
    },
  },
});

export const { addToast, removeToast, clearToasts } = notificationSlice.actions;
export const selectToasts = (state) => state.notifications.toasts;
export default notificationSlice.reducer;
