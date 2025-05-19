import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  sessions: [],
  isLoading: false,
  error: null,
  selectedSession: null,
};

export const scheduleSlice = createSlice({
  name: 'schedule',
  initialState,
  reducers: {
    fetchSessionsStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchSessionsSuccess: (state, action) => {
      state.isLoading = false;
      state.sessions = action.payload;
      state.error = null;
    },
    fetchSessionsFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    addSessionStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    addSessionSuccess: (state, action) => {
      state.isLoading = false;
      state.sessions.push(action.payload);
      state.error = null;
    },
    addSessionFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateSessionStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateSessionSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.sessions.findIndex(session => session.id === action.payload.id);
      if (index !== -1) {
        state.sessions[index] = action.payload;
      }
      state.error = null;
    },
    updateSessionFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteSessionStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteSessionSuccess: (state, action) => {
      state.isLoading = false;
      state.sessions = state.sessions.filter(session => session.id !== action.payload);
      state.error = null;
    },
    deleteSessionFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteSessionsByStudentId: (state, action) => {
      // حذف جميع الجلسات المرتبطة بالطالب
      state.sessions = state.sessions.filter(session => session.studentId !== action.payload);
    },
    selectSession: (state, action) => {
      state.selectedSession = action.payload;
    },
    clearSelectedSession: (state) => {
      state.selectedSession = null;
    },
  },
});

export const {
  fetchSessionsStart,
  fetchSessionsSuccess,
  fetchSessionsFailure,
  addSessionStart,
  addSessionSuccess,
  addSessionFailure,
  updateSessionStart,
  updateSessionSuccess,
  updateSessionFailure,
  deleteSessionStart,
  deleteSessionSuccess,
  deleteSessionFailure,
  selectSession,
  clearSelectedSession,
} = scheduleSlice.actions;

export default scheduleSlice.reducer;
