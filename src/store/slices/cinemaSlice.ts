import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '@/services/api';

export type Cinema = {
  id: string;
  code: string;
  name: string;
  address: string;
  intro: string;
};

export type Room = {
  id: string;
  cinemaId: string;
  code: string;
  seatCount: number;
  features: string;
};

export type Movie = {
  id: string;
  title: string;
  genre: string;
  year: number;
  description: string;
  durationMinutes: number;
};

export type Showtime = {
  id: string;
  movieId: string;
  roomId: string;
  startAt: string;
  defaultPrice: number;
  seatPrices: Record<string, number>;
  soldSeats: string[];
};

export type TicketInvoiceItem =
  | {
      kind: 'ticket';
      movieId?: string;
      movieTitle?: string;
      roomName?: string;
      showtime?: string;
      seat?: string;
      discount?: string;
      price?: number;
    }
  | {
      kind: 'food';
      code: string;
      name: string;
      size: string;
      unitPrice: number;
      qty: number;
      discount: string;
      lineTotal: number;
    };

export type TicketInvoice = {
  id: string;
  paidAt: string;
  customerName?: string;
  showtimeId: string;
  items: TicketInvoiceItem[];
  total: number;
};

export type ConcessionItem = {
  id: string;
  code: string;
  name: string;
  sizes: { label: string; price: number }[];
};

export type InvoiceFood = {
  id: string;
  paidAt: string;
  customerName?: string;
  showtimeId: string | null;
  ticketInvoiceId?: string | null;
  items: {
    kind: string;
    code: string;
    name: string;
    size: string;
    unitPrice: number;
    qty: number;
    discount: string;
    lineTotal: number;
  }[];
  total: number;
};

type CinemaState = {
  cinemas: Cinema[];
  rooms: Room[];
  movies: Movie[];
  showtimes: Showtime[];
  concessions: ConcessionItem[];
  loading: boolean;
  error: string | null;
};

const LS_KEY = 'cinema-app-cache';

function loadPersisted(): Partial<CinemaState> {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const persisted = loadPersisted();

const initialState: CinemaState = {
  cinemas: persisted.cinemas ?? [],
  rooms: persisted.rooms ?? [],
  movies: persisted.movies ?? [],
  showtimes: persisted.showtimes ?? [],
  concessions: persisted.concessions ?? [],
  loading: false,
  error: null,
};

function persistSlice(state: CinemaState) {
  try {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({
        cinemas: state.cinemas,
        rooms: state.rooms,
        movies: state.movies,
        showtimes: state.showtimes,
        concessions: state.concessions,
      }),
    );
  } catch {
    /* ignore */
  }
}

export const fetchAll = createAsyncThunk('cinema/fetchAll', async () => {
  const [cinemas, rooms, movies, showtimes, concessions] = await Promise.all([
    api.get<Cinema[]>('/cinemas'),
    api.get<Room[]>('/rooms'),
    api.get<Movie[]>('/movies'),
    api.get<Showtime[]>('/showtimes'),
    api.get<ConcessionItem[]>('/concessions'),
  ]);
  return {
    cinemas: cinemas.data,
    rooms: rooms.data,
    movies: movies.data,
    showtimes: showtimes.data,
    concessions: concessions.data,
  };
});

export const createShowtime = createAsyncThunk(
  'cinema/createShowtime',
  async (
    payload: {
      movieId: string;
      roomId: string;
      startAt: string;
      defaultPrice: number;
      seatPrices: Record<string, number>;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await api.post<Showtime>('/showtimes', payload);
      return res.data;
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      return rejectWithValue(ax.response?.data?.error ?? 'Không tạo được suất chiếu');
    }
  },
);

export const updateSeatPrices = createAsyncThunk(
  'cinema/updateSeatPrices',
  async (payload: { id: string; seatPrices: Record<string, number> }) => {
    const res = await api.patch<Showtime>(`/showtimes/${payload.id}/seat-prices`, {
      seatPrices: payload.seatPrices,
    });
    return res.data;
  },
);

export const sellTickets = createAsyncThunk(
  'cinema/sellTickets',
  async (
    payload: {
      showtimeId: string;
      seats: string[];
      discounts: Record<string, string>;
      customerName?: string;
      foodLines?: { itemId: string; sizeLabel: string; quantity: number; discount?: string }[];
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await api.post<{ invoice: TicketInvoice; showtime: Showtime }>('/invoices/tickets', payload);
      return res.data;
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      return rejectWithValue(ax.response?.data?.error ?? 'Không bán được vé');
    }
  },
);

export const sellFood = createAsyncThunk(
  'cinema/sellFood',
  async (
    payload: {
      lines: {
        itemId: string;
        sizeLabel: string;
        quantity: number;
        discount?: string;
      }[];
      customerName?: string;
      ticketInvoiceId?: string;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await api.post<{ invoice: InvoiceFood }>('/invoices/food', payload);
      return res.data;
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { error?: string } } };
      return rejectWithValue(ax.response?.data?.error ?? 'Thanh toán thất bại');
    }
  },
);

const cinemaSlice = createSlice({
  name: 'cinema',
  initialState,
  reducers: {
    clearError(state) {
      state.error = null;
    },
    mergeShowtime(state, action: PayloadAction<Showtime>) {
      const idx = state.showtimes.findIndex((s) => s.id === action.payload.id);
      if (idx >= 0) state.showtimes[idx] = action.payload;
      else state.showtimes.push(action.payload);
      persistSlice(state);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAll.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAll.fulfilled, (state, action) => {
        state.loading = false;
        state.cinemas = action.payload.cinemas;
        state.rooms = action.payload.rooms;
        state.movies = action.payload.movies;
        state.showtimes = action.payload.showtimes;
        state.concessions = action.payload.concessions;
        persistSlice(state);
      })
      .addCase(fetchAll.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'Lỗi tải dữ liệu';
      })
      .addCase(createShowtime.fulfilled, (state, action) => {
        state.showtimes.push(action.payload);
        persistSlice(state);
      })
      .addCase(updateSeatPrices.fulfilled, (state, action) => {
        const idx = state.showtimes.findIndex((s) => s.id === action.payload.id);
        if (idx >= 0) state.showtimes[idx] = action.payload;
        persistSlice(state);
      })
      .addCase(sellTickets.fulfilled, (state, action) => {
        const showtime = action.payload.showtime as Showtime;
        const idx = state.showtimes.findIndex((s) => s.id === showtime.id);
        if (idx >= 0) state.showtimes[idx] = showtime;
        persistSlice(state);
      })
      .addCase(sellFood.fulfilled, () => {
        /* food invoice không đổi showtime; có thể refetch stats sau */
      });
  },
});

export const { clearError, mergeShowtime } = cinemaSlice.actions;
export default cinemaSlice.reducer;
