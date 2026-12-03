import { createAsyncThunk } from '@reduxjs/toolkit';
import { createCrudSlice } from '@/app/createCrudSlice';
import { normalizeError } from '@/utils/error';
import { appointmentService } from './appointmentService';

export const updateAppointmentStatus = createAsyncThunk(
  'appointments/updateStatus',
  async ({ id, status }, { rejectWithValue }) => {
    try {
      return await appointmentService.updateStatus(id, status);
    } catch (error) {
      return rejectWithValue(normalizeError(error));
    }
  },
);

export const appointmentCrud = createCrudSlice({
  name: 'appointments',
  service: appointmentService,
  extraReducers: (builder) => {
    builder.addCase(updateAppointmentStatus.fulfilled, (state, action) => {
      const updated = action.payload?.data;
      if (!updated) return;
      const index = state.items.findIndex((item) => item.id === updated.id);
      if (index >= 0) state.items[index] = updated;
      if (state.selected?.id === updated.id) state.selected = updated;
    });
  },
});

export const {
  fetchList: fetchAppointments,
  fetchById: fetchAppointmentById,
  createItem: createAppointment,
  updateItem: updateAppointment,
  deleteItem: deleteAppointment,
} = appointmentCrud.thunks;

export const { selectState: selectAppointmentsState } = appointmentCrud.selectors;

export default appointmentCrud.reducer;
