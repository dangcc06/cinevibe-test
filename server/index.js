const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const PORT = process.env.PORT || 3840;
const JWT_SECRET = process.env.JWT_SECRET || 'cinema-dev-secret-change-me';
const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'db.json');

function seedUserRecords() {
  return [
    {
      id: 'u_admin',
      username: 'admin',
      passwordHash: bcrypt.hashSync('admin123', 10),
      role: 'admin',
    },
  ];
}

function ensureDb() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbPath)) {
    const seed = defaultSeed();
    fs.writeFileSync(dbPath, JSON.stringify(seed, null, 2), 'utf8');
  }
}

function defaultSeed() {
  const cinemaId = 'c1';
  const roomId = 'r1';
  const roomId2 = 'r2';
  return {
    users: seedUserRecords(),
    cinemas: [
      {
        id: cinemaId,
        code: 'CGV-HN',
        name: 'CGV Vincom Bà Triệu',
        address: '191 Bà Triệu, Hà Nội',
        intro: 'Rạp hiện đại, âm thanh Dolby Atmos',
      },
    ],
    rooms: [
      {
        id: roomId,
        cinemaId,
        code: 'P01',
        seatCount: 40,
        features: 'IMAX, ghế da',
      },
      {
        id: roomId2,
        cinemaId,
        code: 'P02',
        seatCount: 30,
        features: '2D tiêu chuẩn',
      },
    ],
    movies: [
      {
        id: 'm1',
        title: 'Dune: Part Two',
        genre: 'Khoa học viễn tưởng',
        year: 2024,
        description: 'Hành trình trên sao cát Arrakis.',
        durationMinutes: 166,
      },
      {
        id: 'm2',
        title: 'Oppenheimer',
        genre: 'Lịch sử',
        year: 2023,
        description: 'Câu chuyện về bom nguyên tử.',
        durationMinutes: 180,
      },
    ],
    showtimes: [],
    concessions: [
      {
        id: 'f1',
        code: 'POP',
        name: 'Bỏng ngô',
        sizes: [
          { label: 'S', price: 35000 },
          { label: 'M', price: 45000 },
          { label: 'L', price: 55000 },
        ],
      },
      {
        id: 'f2',
        code: 'PEP',
        name: 'Pepsi',
        sizes: [
          { label: 'Ly S', price: 25000 },
          { label: 'Ly M', price: 30000 },
          { label: 'Ly L', price: 35000 },
        ],
      },
    ],
    invoices: [],
  };
}

function readDb() {
  ensureDb();
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  if (!Array.isArray(db.users) || db.users.length === 0) {
    db.users = seedUserRecords();
    writeDb(db);
  }
  return db;
}

function writeDb(db) {
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
}

function seatLabels(count) {
  const perRow = 10;
  const seats = [];
  let n = 0;
  for (let r = 0; n < count; r += 1) {
    const letter = String.fromCharCode(65 + r);
    for (let c = 1; c <= perRow && n < count; c += 1) {
      seats.push(`${letter}${c}`);
      n += 1;
    }
  }
  return seats;
}

function getRoom(db, roomId) {
  return db.rooms.find((r) => r.id === roomId);
}

function getMovie(db, movieId) {
  return db.movies.find((m) => m.id === movieId);
}

function showtimeEnd(startMs, durationMinutes) {
  return startMs + durationMinutes * 60 * 1000;
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return !(aEnd <= bStart || aStart >= bEnd);
}

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return res.status(401).json({ error: 'Chưa đăng nhập' });
  try {
    const payload = jwt.verify(m[1], JWT_SECRET);
    req.user = { id: payload.sub, username: payload.username, role: payload.role };
    return next();
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ' });
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên được thao tác' });
  return next();
}

function authGate(req, res, next) {
  if (!req.path.startsWith('/api')) return next();
  if (
    (req.path === '/api/auth/login' || req.path === '/api/auth/register') &&
    req.method === 'POST'
  ) {
    return next();
  }
  return authRequired(req, res, next);
}

ensureDb();
const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Thiếu tên đăng nhập hoặc mật khẩu' });
  if (String(username).length < 3 || String(password).length < 4) {
    return res.status(400).json({ error: 'Tên đăng nhập ≥3 ký tự, mật khẩu ≥4 ký tự' });
  }
  const db = readDb();
  if (db.users.some((u) => u.username === username)) {
    return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại' });
  }
  const user = {
    id: uid('u'),
    username: String(username).trim(),
    passwordHash: bcrypt.hashSync(String(password), 10),
    role: 'user',
  };
  db.users.push(user);
  writeDb(db);
  const token = signToken(user);
  res.status(201).json({
    token,
    user: { id: user.id, username: user.username, role: user.role },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Thiếu tên đăng nhập hoặc mật khẩu' });
  const db = readDb();
  const user = db.users.find((u) => u.username === username);
  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu' });
  }
  const token = signToken(user);
  res.json({
    token,
    user: { id: user.id, username: user.username, role: user.role },
  });
});

app.use(authGate);

app.get('/api/auth/me', (req, res) => {
  res.json({ user: { id: req.user.id, username: req.user.username, role: req.user.role } });
});

app.get('/api/cinemas', (_req, res) => {
  res.json(readDb().cinemas);
});

app.post('/api/cinemas', adminOnly, (req, res) => {
  const { code, name, address, intro } = req.body || {};
  if (!code || !name) return res.status(400).json({ error: 'Thiếu mã hoặc tên rạp' });
  const db = readDb();
  const row = {
    id: uid('c'),
    code: String(code).trim(),
    name: String(name).trim(),
    address: address != null ? String(address) : '',
    intro: intro != null ? String(intro) : '',
  };
  db.cinemas.push(row);
  writeDb(db);
  res.status(201).json(row);
});

app.put('/api/cinemas/:id', adminOnly, (req, res) => {
  const db = readDb();
  const row = db.cinemas.find((c) => c.id === req.params.id);
  if (!row) return res.status(404).json({ error: 'Không tìm thấy rạp' });
  const { code, name, address, intro } = req.body || {};
  if (code != null) row.code = String(code).trim();
  if (name != null) row.name = String(name).trim();
  if (address != null) row.address = String(address);
  if (intro != null) row.intro = String(intro);
  writeDb(db);
  res.json(row);
});

app.delete('/api/cinemas/:id', adminOnly, (req, res) => {
  const db = readDb();
  const hasRooms = db.rooms.some((r) => r.cinemaId === req.params.id);
  if (hasRooms) return res.status(409).json({ error: 'Rạp còn phòng chiếu, không xóa được' });
  const idx = db.cinemas.findIndex((c) => c.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Không tìm thấy rạp' });
  db.cinemas.splice(idx, 1);
  writeDb(db);
  res.status(204).end();
});

app.get('/api/rooms', (req, res) => {
  const db = readDb();
  const { cinemaId } = req.query;
  let rooms = db.rooms;
  if (cinemaId) rooms = rooms.filter((r) => r.cinemaId === cinemaId);
  res.json(rooms);
});

app.get('/api/movies', (_req, res) => {
  res.json(readDb().movies);
});

app.post('/api/movies', adminOnly, (req, res) => {
  const { title, genre, year, description, durationMinutes } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Thiếu tên phim' });
  const db = readDb();
  const row = {
    id: uid('m'),
    title: String(title).trim(),
    genre: genre != null ? String(genre) : '',
    year: Number(year) || new Date().getFullYear(),
    description: description != null ? String(description) : '',
    durationMinutes: Math.max(30, Number(durationMinutes) || 120),
  };
  db.movies.push(row);
  writeDb(db);
  res.status(201).json(row);
});

app.put('/api/movies/:id', adminOnly, (req, res) => {
  const db = readDb();
  const row = db.movies.find((m) => m.id === req.params.id);
  if (!row) return res.status(404).json({ error: 'Không tìm thấy phim' });
  const { title, genre, year, description, durationMinutes } = req.body || {};
  if (title != null) row.title = String(title).trim();
  if (genre != null) row.genre = String(genre);
  if (year != null) row.year = Number(year) || row.year;
  if (description != null) row.description = String(description);
  if (durationMinutes != null) row.durationMinutes = Math.max(30, Number(durationMinutes) || row.durationMinutes);
  writeDb(db);
  res.json(row);
});

app.delete('/api/movies/:id', adminOnly, (req, res) => {
  const db = readDb();
  const used = db.showtimes.some((s) => s.movieId === req.params.id);
  if (used) return res.status(409).json({ error: 'Phim đã có suất chiếu, không xóa được' });
  const idx = db.movies.findIndex((m) => m.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Không tìm thấy phim' });
  db.movies.splice(idx, 1);
  writeDb(db);
  res.status(204).end();
});

app.get('/api/showtimes', (req, res) => {
  const db = readDb();
  let list = db.showtimes;
  const { roomId, movieId } = req.query;
  if (roomId) list = list.filter((s) => s.roomId === roomId);
  if (movieId) list = list.filter((s) => s.movieId === movieId);
  list = [...list].sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  res.json(list);
});

app.post('/api/showtimes', (req, res) => {
  const { movieId, roomId, startAt, defaultPrice, seatPrices } = req.body;
  const db = readDb();
  const room = getRoom(db, roomId);
  const movie = getMovie(db, movieId);
  if (!room || !movie) return res.status(400).json({ error: 'Phim hoặc phòng không tồn tại' });
  const startMs = new Date(startAt).getTime();
  if (Number.isNaN(startMs)) return res.status(400).json({ error: 'Thời gian không hợp lệ' });
  const endMs = showtimeEnd(startMs, movie.durationMinutes);
  const seats = seatLabels(room.seatCount);
  for (const s of db.showtimes) {
    if (s.roomId !== roomId) continue;
    const m = getMovie(db, s.movieId);
    if (!m) continue;
    const sStart = new Date(s.startAt).getTime();
    const sEnd = showtimeEnd(sStart, m.durationMinutes);
    if (overlaps(startMs, endMs, sStart, sEnd)) {
      return res.status(409).json({ error: 'Phòng đã có suất chiếu trùng khung giờ' });
    }
  }
  const prices = { ...seatPrices };
  seats.forEach((key) => {
    if (prices[key] == null) prices[key] = Number(defaultPrice) || 0;
  });
  const show = {
    id: uid('st'),
    movieId,
    roomId,
    startAt: new Date(startAt).toISOString(),
    defaultPrice: Number(defaultPrice) || 0,
    seatPrices: prices,
    soldSeats: [],
  };
  db.showtimes.push(show);
  writeDb(db);
  res.status(201).json(show);
});

app.patch('/api/showtimes/:id/seat-prices', (req, res) => {
  const db = readDb();
  const st = db.showtimes.find((x) => x.id === req.params.id);
  if (!st) return res.status(404).json({ error: 'Không tìm thấy suất chiếu' });
  const room = getRoom(db, st.roomId);
  const seats = seatLabels(room.seatCount);
  const incoming = req.body.seatPrices || {};
  const merged = { ...st.seatPrices };
  seats.forEach((k) => {
    if (incoming[k] != null) merged[k] = Number(incoming[k]);
  });
  st.seatPrices = merged;
  writeDb(db);
  res.json(st);
});

app.post('/api/invoices/tickets', (req, res) => {
  const { showtimeId, seats, discounts, customerName, foodLines } = req.body;
  if (!showtimeId || !Array.isArray(seats) || seats.length === 0) {
    return res.status(400).json({ error: 'Thiếu suất chiếu hoặc ghế' });
  }
  const db = readDb();
  const st = db.showtimes.find((x) => x.id === showtimeId);
  if (!st) return res.status(404).json({ error: 'Suất chiếu không tồn tại' });
  const room = getRoom(db, st.roomId);
  const movie = getMovie(db, st.movieId);
  const valid = new Set(seatLabels(room.seatCount));
  for (const seat of seats) {
    if (!valid.has(seat)) return res.status(400).json({ error: `Ghế không hợp lệ: ${seat}` });
    if (st.soldSeats.includes(seat)) return res.status(409).json({ error: `Ghế đã bán: ${seat}` });
  }
  const disc = discounts && typeof discounts === 'object' ? discounts : {};
  let ticketTotal = 0;
  const ticketItems = seats.map((seat) => {
    const base = st.seatPrices[seat] ?? st.defaultPrice;
    const d = disc[seat] || '';
    let price = base;
    if (d.endsWith('%')) {
      const pct = parseFloat(d);
      if (!Number.isNaN(pct)) price = Math.round(base * (1 - pct / 100));
    } else if (d && !Number.isNaN(Number(d))) {
      price = Math.max(0, base - Number(d));
    }
    ticketTotal += price;
    return {
      kind: 'ticket',
      movieId: movie.id,
      movieTitle: movie.title,
      roomName: `${room.code} (${room.features})`,
      showtime: new Date(st.startAt).toLocaleString('vi-VN'),
      seat,
      discount: d || '—',
      price,
    };
  });

  let foodTotal = 0;
  const foodItems = [];
  if (Array.isArray(foodLines) && foodLines.length) {
    for (const line of foodLines) {
      const item = db.concessions.find((c) => c.id === line.itemId);
      if (!item) return res.status(400).json({ error: 'Mặt hàng không tồn tại' });
      const size = item.sizes.find((s) => s.label === line.sizeLabel);
      if (!size) return res.status(400).json({ error: 'Kích thước không hợp lệ' });
      const qty = Math.max(1, Number(line.quantity) || 1);
      const fd = line.discount || '';
      let unit = size.price;
      if (fd.endsWith('%')) {
        const pct = parseFloat(fd);
        if (!Number.isNaN(pct)) unit = Math.round(size.price * (1 - pct / 100));
      } else if (fd && !Number.isNaN(Number(fd))) {
        unit = Math.max(0, size.price - Number(fd));
      }
      const lineTotal = unit * qty;
      foodTotal += lineTotal;
      foodItems.push({
        kind: 'food',
        code: item.code,
        name: item.name,
        size: size.label,
        unitPrice: size.price,
        qty,
        discount: fd || '—',
        lineTotal,
      });
    }
  }

  const total = ticketTotal + foodTotal;
  const inv = {
    id: uid('inv'),
    paidAt: new Date().toISOString(),
    customerName: customerName || '',
    showtimeId,
    items: [...ticketItems, ...foodItems],
    total,
  };
  st.soldSeats.push(...seats);
  db.invoices.push(inv);
  writeDb(db);
  res.status(201).json({ invoice: inv, showtime: st });
});

app.post('/api/invoices/food', (req, res) => {
  const { lines, customerName, ticketInvoiceId } = req.body;
  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ error: 'Giỏ hàng trống' });
  }
  const db = readDb();
  let foodTotal = 0;
  const foodItems = [];
  for (const line of lines) {
    const item = db.concessions.find((c) => c.id === line.itemId);
    if (!item) return res.status(400).json({ error: 'Mặt hàng không tồn tại' });
    const size = item.sizes.find((s) => s.label === line.sizeLabel);
    if (!size) return res.status(400).json({ error: 'Kích thước không hợp lệ' });
    const qty = Math.max(1, Number(line.quantity) || 1);
    const fd = line.discount || '';
    let unit = size.price;
    if (fd.endsWith('%')) {
      const pct = parseFloat(fd);
      if (!Number.isNaN(pct)) unit = Math.round(size.price * (1 - pct / 100));
    } else if (fd && !Number.isNaN(Number(fd))) {
      unit = Math.max(0, size.price - Number(fd));
    }
    const lineTotal = unit * qty;
    foodTotal += lineTotal;
    foodItems.push({
      kind: 'food',
      code: item.code,
      name: item.name,
      size: size.label,
      unitPrice: size.price,
      qty,
      discount: fd || '—',
      lineTotal,
    });
  }
  let showtimeId = null;
  if (ticketInvoiceId) {
    const ref = db.invoices.find((i) => i.id === ticketInvoiceId);
    if (ref) showtimeId = ref.showtimeId;
  }
  const inv = {
    id: uid('inv'),
    paidAt: new Date().toISOString(),
    customerName: customerName || '',
    showtimeId,
    ticketInvoiceId: ticketInvoiceId || null,
    items: foodItems,
    total: foodTotal,
  };
  db.invoices.push(inv);
  writeDb(db);
  res.status(201).json({ invoice: inv });
});

app.get('/api/concessions', (_req, res) => {
  res.json(readDb().concessions);
});

function invoiceInRange(inv, fromMs, toMs) {
  const t = new Date(inv.paidAt).getTime();
  return t >= fromMs && t <= toMs;
}

app.get('/api/stats/by-movie', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'Thiếu from/to' });
  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();
  const db = readDb();
  const map = new Map();
  for (const inv of db.invoices) {
    if (!invoiceInRange(inv, fromMs, toMs)) continue;
    for (const it of inv.items) {
      if (it.kind !== 'ticket') continue;
      const cur = map.get(it.movieId) || {
        movieId: it.movieId,
        movieTitle: it.movieTitle,
        tickets: 0,
        revenue: 0,
      };
      cur.tickets += 1;
      cur.revenue += it.price;
      map.set(it.movieId, cur);
    }
  }
  const rows = [...map.values()].sort((a, b) => b.revenue - a.revenue);
  res.json(rows);
});

app.get('/api/stats/by-cinema', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'Thiếu from/to' });
  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();
  const db = readDb();
  const map = new Map();
  for (const inv of db.invoices) {
    if (!inv.showtimeId) continue;
    if (!invoiceInRange(inv, fromMs, toMs)) continue;
    const st = db.showtimes.find((s) => s.id === inv.showtimeId);
    if (!st) continue;
    const room = getRoom(db, st.roomId);
    if (!room) continue;
    const cinema = db.cinemas.find((c) => c.id === room.cinemaId);
    if (!cinema) continue;
    let tickets = 0;
    let revenue = 0;
    for (const it of inv.items) {
      if (it.kind !== 'ticket') continue;
      tickets += 1;
      revenue += it.price;
    }
    if (tickets === 0) continue;
    const cur = map.get(cinema.id) || {
      cinemaId: cinema.id,
      cinemaCode: cinema.code,
      cinemaName: cinema.name,
      tickets: 0,
      revenue: 0,
    };
    cur.tickets += tickets;
    cur.revenue += revenue;
    map.set(cinema.id, cur);
  }
  const rows = [...map.values()].sort((a, b) => b.revenue - a.revenue);
  res.json(rows);
});

app.get('/api/stats/movie/:movieId/showtimes', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'Thiếu from/to' });
  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();
  const { movieId } = req.params;
  const db = readDb();
  const sts = db.showtimes.filter((s) => s.movieId === movieId);
  const rows = sts
    .map((st) => {
      let tickets = 0;
      let revenue = 0;
      for (const inv of db.invoices) {
        if (inv.showtimeId !== st.id) continue;
        if (!invoiceInRange(inv, fromMs, toMs)) continue;
        for (const it of inv.items) {
          if (it.kind !== 'ticket') continue;
          tickets += 1;
          revenue += it.price;
        }
      }
      return {
        showtimeId: st.id,
        startAt: st.startAt,
        roomId: st.roomId,
        tickets,
        revenue,
      };
    })
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  res.json(rows);
});

app.get('/api/stats/cinema/:cinemaId/showtimes', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'Thiếu from/to' });
  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();
  const { cinemaId } = req.params;
  const db = readDb();
  const roomIds = new Set(db.rooms.filter((r) => r.cinemaId === cinemaId).map((r) => r.id));
  const sts = db.showtimes.filter((s) => roomIds.has(s.roomId));
  const rows = sts
    .map((st) => {
      let tickets = 0;
      let revenue = 0;
      for (const inv of db.invoices) {
        if (inv.showtimeId !== st.id) continue;
        if (!invoiceInRange(inv, fromMs, toMs)) continue;
        for (const it of inv.items) {
          if (it.kind !== 'ticket') continue;
          tickets += 1;
          revenue += it.price;
        }
      }
      const movie = getMovie(db, st.movieId);
      return {
        showtimeId: st.id,
        startAt: st.startAt,
        movieTitle: movie ? movie.title : '',
        tickets,
        revenue,
      };
    })
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  res.json(rows);
});

app.get('/api/stats/showtime/:showtimeId/invoices', (req, res) => {
  const db = readDb();
  const { showtimeId } = req.params;
  const list = db.invoices
    .filter((i) => i.showtimeId === showtimeId)
    .map((inv) => {
      let tickets = 0;
      let ticketMoney = 0;
      for (const it of inv.items) {
        if (it.kind !== 'ticket') continue;
        tickets += 1;
        ticketMoney += it.price;
      }
      return {
        id: inv.id,
        customerName: inv.customerName,
        paidAt: inv.paidAt,
        ticketCount: tickets,
        ticketTotal: ticketMoney,
      };
    })
    .sort((a, b) => new Date(a.paidAt) - new Date(b.paidAt));
  res.json(list);
});

app.listen(PORT, () => {
  console.log(`Cinema API http://127.0.0.1:${PORT}`);
  console.log('Đăng nhập admin mặc định: admin / admin123');
});
