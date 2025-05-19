import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';

import authReducer from './auth/authSlice';
import usersReducer from './users/usersSlice';
import studentsReducer from './students/studentsSlice';
import scheduleReducer from './schedule/scheduleSlice';
import reviewReducer from './review/reviewSlice';
import competitionsReducer from './competitions/competitionsSlice';

const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['auth'], // only auth will be persisted
};

const rootReducer = combineReducers({
  auth: authReducer,
  users: usersReducer,
  students: studentsReducer,
  schedule: scheduleReducer,
  review: reviewReducer,
  competitions: competitionsReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE', 'persist/REGISTER'],
      },
    }),
});

export const persistor = persistStore(store);
