import { createSlice } from '@reduxjs/toolkit';

const normalizeRole = (role) => (role === 'user' ? 'student' : role || 'student');

const initialState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  viewMode: null, // Allows admin to preview 'admin' | 'teacher' | 'student'
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = true;
      state.user = action.payload
        ? { ...action.payload, role: normalizeRole(action.payload.role) }
        : null;
      state.viewMode = null;
      state.error = null;
    },
    loginFailure: (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.viewMode = null;
      state.error = action.payload;
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.viewMode = null;
      state.error = null;
    },
    registerStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    registerSuccess: (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = true;
      state.user = action.payload
        ? { ...action.payload, role: normalizeRole(action.payload.role) }
        : null;
      state.viewMode = null;
      state.error = null;
    },
    registerFailure: (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.viewMode = null;
      state.error = action.payload;
    },
    updateUserProfile: (state, action) => {
      if (!state.user) return;
      const nextPayload = { ...action.payload };
      if (nextPayload.role !== undefined) {
        nextPayload.role = normalizeRole(nextPayload.role);
        if (nextPayload.role !== 'admin') {
          state.viewMode = null;
        }
      }
      state.user = { ...state.user, ...nextPayload };
    },
    setViewMode: (state, action) => {
      if (state.user?.role === 'admin') {
        state.viewMode = action.payload;
      }
    },
    clearAuthError: (state) => {
      state.error = null;
    },
  },
});

export const {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  registerStart,
  registerSuccess,
  registerFailure,
  updateUserProfile,
  setViewMode,
  clearAuthError,
} = authSlice.actions;

export const getEffectiveRole = (authState) => {
  const actualRole = normalizeRole(authState?.user?.role);
  if (actualRole === 'admin' && authState?.viewMode) {
    return authState.viewMode;
  }
  return actualRole;
};

export default authSlice.reducer;
