import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  competitions: [],
  isLoading: false,
  error: null,
  selectedCompetition: null,
  activeCompetition: null,
};

export const competitionsSlice = createSlice({
  name: 'competitions',
  initialState,
  reducers: {
    fetchCompetitionsStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchCompetitionsSuccess: (state, action) => {
      state.isLoading = false;
      state.competitions = action.payload;
      state.error = null;
    },
    fetchCompetitionsFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    addCompetitionStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    addCompetitionSuccess: (state, action) => {
      state.isLoading = false;
      state.competitions.push(action.payload);
      state.error = null;
    },
    addCompetitionFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateCompetitionStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateCompetitionSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.competitions.findIndex(competition => competition.id === action.payload.id);
      if (index !== -1) {
        state.competitions[index] = action.payload;
      }
      state.error = null;
    },
    updateCompetitionFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteCompetitionStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteCompetitionSuccess: (state, action) => {
      state.isLoading = false;
      state.competitions = state.competitions.filter(competition => competition.id !== action.payload);
      state.error = null;
    },
    deleteCompetitionFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    removeStudentFromCompetitions: (state, action) => {
      // إزالة الطالب من جميع المسابقات
      state.competitions = state.competitions.map(competition => {
        if (competition.participants && competition.participants.includes(action.payload)) {
          return {
            ...competition,
            participants: competition.participants.filter(participantId => participantId !== action.payload)
          };
        }
        return competition;
      });
    },
    selectCompetition: (state, action) => {
      state.selectedCompetition = action.payload;
    },
    clearSelectedCompetition: (state) => {
      state.selectedCompetition = null;
    },
    startCompetition: (state, action) => {
      state.activeCompetition = action.payload;
    },
    endCompetition: (state) => {
      state.activeCompetition = null;
    },
    addCompetitionResult: (state, action) => {
      const { competitionId, result } = action.payload;
      const competition = state.competitions.find(comp => comp.id === competitionId);
      if (competition) {
        if (!competition.results) {
          competition.results = [];
        }
        competition.results.push(result);
      }
    },
  },
});

export const {
  fetchCompetitionsStart,
  fetchCompetitionsSuccess,
  fetchCompetitionsFailure,
  addCompetitionStart,
  addCompetitionSuccess,
  addCompetitionFailure,
  updateCompetitionStart,
  updateCompetitionSuccess,
  updateCompetitionFailure,
  deleteCompetitionStart,
  deleteCompetitionSuccess,
  deleteCompetitionFailure,
  selectCompetition,
  clearSelectedCompetition,
  startCompetition,
  endCompetition,
  addCompetitionResult,
} = competitionsSlice.actions;

export default competitionsSlice.reducer;
