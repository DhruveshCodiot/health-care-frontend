import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { REQUEST_STATUS } from '@/app/createCrudSlice';
import { normalizeError } from '@/utils/error';
import { dashboardService } from './dashboardService';

export const fetchDashboard = createAsyncThunk(
  'dashboard/fetchOverview',
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await dashboardService.getOverview(params);
      return data;
    } catch (error) {
      return rejectWithValue(normalizeError(error));
    }
  },
);

export const fetchAdmissionsTrend = createAsyncThunk(
  'dashboard/fetchAdmissionsTrend',
  async (range, { rejectWithValue }) => {
    try {
      const { data } = await dashboardService.getAdmissionsTrend(range);
      return data;
    } catch (error) {
      return rejectWithValue(normalizeError(error));
    }
  },
);

const initialState = {
  overview: null,
  status: REQUEST_STATUS.IDLE,
  error: null,
  lastUpdated: null,
  admissionsRange: '7d',
  admissionsTrend: [],
  admissionsStatus: REQUEST_STATUS.IDLE,
  admissionsError: null,
};

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboard.pending, (state) => {
        state.status = REQUEST_STATUS.LOADING;
        state.error = null;
      })
      .addCase(fetchDashboard.fulfilled, (state, action) => {
        state.status = REQUEST_STATUS.SUCCEEDED;
        state.overview = action.payload;
        state.lastUpdated = new Date().toISOString();
        if (state.admissionsStatus === REQUEST_STATUS.IDLE) {
          state.admissionsTrend = action.payload?.admissionsTrend ?? [];
        }
      })
      .addCase(fetchDashboard.rejected, (state, action) => {
        state.status = REQUEST_STATUS.FAILED;
        state.error = action.payload ?? normalizeError(action.error);
      })
      .addCase(fetchAdmissionsTrend.pending, (state, action) => {
        state.admissionsStatus = REQUEST_STATUS.LOADING;
        state.admissionsError = null;
        state.admissionsRange = action.meta.arg;
      })
      .addCase(fetchAdmissionsTrend.fulfilled, (state, action) => {
        if (state.admissionsRange !== action.meta.arg) return;
        state.admissionsStatus = REQUEST_STATUS.SUCCEEDED;
        state.admissionsTrend = action.payload ?? [];
      })
      .addCase(fetchAdmissionsTrend.rejected, (state, action) => {
        if (state.admissionsRange !== action.meta.arg) return;
        state.admissionsStatus = REQUEST_STATUS.FAILED;
        state.admissionsError = action.payload ?? normalizeError(action.error);
      });
  },
});

export const selectDashboard = (state) => state.dashboard;

export default dashboardSlice.reducer;
