import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '@/services/api';

const AUTH_TOKEN_LS = 'cinema_auth_token';

export type AuthUser = {
  id: string;
  username: string;
  role: 'admin' | 'user';
};

type AuthState = {
  ready: boolean;
  token: string | null;
  user: AuthUser | null;
};

const initialState: AuthState = {
  ready: false,
  token: typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_LS) : null,
  user: null,
};

export const bootstrapAuth = createAsyncThunk('auth/bootstrap', async () => {
  const token = localStorage.getItem(AUTH_TOKEN_LS);
  if (!token) {
    return { user: null as AuthUser | null };
  }
  try {
    const res = await api.get<{ user: AuthUser }>('/auth/me');
    return { user: res.data.user };
  } catch {
    localStorage.removeItem(AUTH_TOKEN_LS);
    return { user: null as AuthUser | null };
  }
});

export const login = createAsyncThunk(
  'auth/login',
  async (payload: { username: string; password: string }, { rejectWithValue }) => {
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', payload);
      localStorage.setItem(AUTH_TOKEN_LS, res.data.token);
      return res.data;
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      return rejectWithValue(ax.response?.data?.error ?? 'Đăng nhập thất bại');
    }
  },
);

export const register = createAsyncThunk(
  'auth/register',
  async (payload: { username: string; password: string }, { rejectWithValue }) => {
    try {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/register', payload);
      localStorage.setItem(AUTH_TOKEN_LS, res.data.token);
      return res.data;
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      return rejectWithValue(ax.response?.data?.error ?? 'Đăng ký thất bại');
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      localStorage.removeItem(AUTH_TOKEN_LS);
      state.token = null;
      state.user = null;
      state.ready = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuth.pending, (state) => {
        state.ready = false;
      })
      .addCase(bootstrapAuth.fulfilled, (state, action) => {
        state.ready = true;
        state.user = action.payload.user;
        state.token = localStorage.getItem(AUTH_TOKEN_LS);
      })
      .addCase(bootstrapAuth.rejected, (state) => {
        state.ready = true;
        state.user = null;
        state.token = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.ready = true;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.ready = true;
      });
  },
});

export const { logout } = authSlice.actions;
export default authSlice.reducer;
