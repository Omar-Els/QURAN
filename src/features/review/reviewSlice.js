import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  reviews: [],
  isLoading: false,
  error: null,
  selectedReview: null,
};

export const reviewSlice = createSlice({
  name: 'review',
  initialState,
  reducers: {
    fetchReviewsStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchReviewsSuccess: (state, action) => {
      state.isLoading = false;
      state.reviews = action.payload;
      state.error = null;
    },
    fetchReviewsFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    addReviewStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    addReviewSuccess: (state, action) => {
      state.isLoading = false;
      state.reviews.push(action.payload);
      state.error = null;
    },
    addReviewFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateReviewStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateReviewSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.reviews.findIndex(review => review.id === action.payload.id);
      if (index !== -1) {
        state.reviews[index] = action.payload;
      }
      state.error = null;
    },
    updateReviewFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteReviewStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteReviewSuccess: (state, action) => {
      state.isLoading = false;
      state.reviews = state.reviews.filter(review => review.id !== action.payload);
      state.error = null;
    },
    deleteReviewFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteReviewsByStudentId: (state, action) => {
      // حذف جميع المراجعات المرتبطة بالطالب
      state.reviews = state.reviews.filter(review => review.studentId !== action.payload);
    },
    selectReview: (state, action) => {
      state.selectedReview = action.payload;
    },
    clearSelectedReview: (state) => {
      state.selectedReview = null;
    },
  },
});

export const {
  fetchReviewsStart,
  fetchReviewsSuccess,
  fetchReviewsFailure,
  addReviewStart,
  addReviewSuccess,
  addReviewFailure,
  updateReviewStart,
  updateReviewSuccess,
  updateReviewFailure,
  deleteReviewStart,
  deleteReviewSuccess,
  deleteReviewFailure,
  selectReview,
  clearSelectedReview,
} = reviewSlice.actions;

export default reviewSlice.reducer;
