import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  students: [],
  isLoading: false,
  error: null,
  selectedStudent: null,
};

export const studentsSlice = createSlice({
  name: 'students',
  initialState,
  reducers: {
    fetchStudentsStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchStudentsSuccess: (state, action) => {
      state.isLoading = false;
      state.students = action.payload;
      state.error = null;
    },
    fetchStudentsFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    addStudentStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    addStudentSuccess: (state, action) => {
      state.isLoading = false;
      state.students.push(action.payload);
      state.error = null;
    },
    addStudentFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateStudentStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateStudentSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.students.findIndex(student => student.id === action.payload.id);
      if (index !== -1) {
        state.students[index] = action.payload;
      }
      state.error = null;
    },
    updateStudentFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteStudentStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteStudentSuccess: (state, action) => {
      state.isLoading = false;
      state.students = state.students.filter(student => student.id !== action.payload);
      state.error = null;
    },
    deleteStudentFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    selectStudent: (state, action) => {
      state.selectedStudent = action.payload;
    },
    clearSelectedStudent: (state) => {
      state.selectedStudent = null;
    },
  },
});

export const {
  fetchStudentsStart,
  fetchStudentsSuccess,
  fetchStudentsFailure,
  addStudentStart,
  addStudentSuccess,
  addStudentFailure,
  updateStudentStart,
  updateStudentSuccess,
  updateStudentFailure,
  deleteStudentStart,
  deleteStudentSuccess,
  deleteStudentFailure,
  selectStudent,
  clearSelectedStudent,
} = studentsSlice.actions;

export default studentsSlice.reducer;
