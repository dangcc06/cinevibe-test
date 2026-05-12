import { configureStore } from '@reduxjs/toolkit';
import cinemaReducer from '@/store/slices/cinemaSlice';
import authReducer from '@/store/slices/authSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cinema: cinemaReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
