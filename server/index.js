const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const db = require('./db');
const checkBan = require('./middleware/checkBan');
const requireAdmin = require('./middleware/requireAdmin');
const crypto = require('crypto');
require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET não está definido — o servidor recusa-se a arrancar. Define um segredo forte no .env');
  process.exit(1);
}

const authRoutes = require('./routes/auth');
const reportRoutes = require('./routes/reports');
const statsRoutes = require('./routes/stats');
const adminRoutes = require('./routes/admin');
const initDB = require('./init_db');
const { startCleanupScheduler } = require('./cleanup');

// CORS compara apenas esquema+host (sem path). CLIENT_BASE_URL pode incluir um
// sub-caminho (ex.: GitHub Pages: https://fbarata03.github.io/BAFLY) — por isso
// extraímos também a origem "nua" desse URL.
const clientOrigin = (() => {
  try { return new URL(process.env.CLIENT_BASE_URL).origin; } catch { return null; }
})();

const ALLOWED_ORIGINS = [
  process.env.CLIENT_BASE_URL,
  clientOrigin,
  'http://localhost:5173',
  'http://localhost:3000',
  'https://bafly.online',
  'https://www.bafly.online',
  'https://bafly.net',
  'https://www.bafly.net',
  'https://fbarata03.github.io',
  'https://api.bafly.online',
  'https://bafly-site.fbnex.com',
].filter(Boolean);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true
  },
  pingTimeout: 20000,
  pingInterval: 25000,
  upgradeTimeout: 10000,
  transports: ['websocket', 'polling']
});

// Log de arranque
console.log('[ENV] ADMIN_USERNAME:', process.env.ADMIN_USERNAME || 'admin (default)');
console.log('[ENV] ADMIN_PASSWORD:', process.env.ADMIN_PASSWORD ? 'SET ✓' : 'MISSING ✗ — admin login desativado!');
console.log('[ENV] GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? 'SET' : 'MISSING');
console.log('[ENV] GOOGLE_CLIENT_SECRET:', process.env.GOOGLE_CLIENT_SECRET ? 'SET' : 'MISSING');
console.log('[ENV] GOOGLE_REDIRECT_URI:', process.env.GOOGLE_REDIRECT_URI || 'MISSING');
console.log('[ENV] FACEBOOK_APP_ID:', process.env.FACEBOOK_APP_ID ? 'SET' : 'MISSING');
console.log('[ENV] FACEBOOK_APP_SECRET:', process.env.FACEBOOK_APP_SECRET ? 'SET' : 'MISSING');
console.log('[ENV] FACEBOOK_REDIRECT_URI:', process.env.FACEBOOK_REDIRECT_URI || 'MISSING');
console.log('[ENV] CLIENT_BASE_URL:', process.env.CLIENT_BASE_URL);

const startServer = async () => {
  try {
    await initDB();
  } catch (error) {
    console.error('[DB] initialization failed:', error.message);
  }

  startCleanupScheduler();

  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);

    const selfUrl = process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
    setInterval(async () => {
      try {
        await fetch(`${selfUrl}/healthz`, { signal: AbortSignal.timeout(8000) });
      } catch (e) {
        console.warn('[KEEP-ALIVE] ping falhou:', e.message);
      }
    }, 4 * 60 * 1000);
  });
};

startServer();

// Trust Render/Netlify proxy
app.set('trust proxy', 1);

// Rate limiting — definido ANTES das rotas para funcionar corretamente
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const apiLimiter  = rateLimit({ windowMs: 60 * 1000, max: 150, standardHeaders: true, legacyHeaders: false });

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "wss:", "https:"],
      mediaSrc: ["'self'", "blob:"],
      workerSrc: ["'self'", "blob:"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    return callback(new Error('CORS: origem não permitida'));
  },
  credentials: true,
  optionsSuccessStatus: 200
}));
app.use(express.json({ limit: '32kb' }));
app.use('/api/auth', authLimiter);
app.use(apiLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/healthz', (req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

const safeDbError = (e) => {
  const code = e && (e.code || e.errno || e.sqlState) ? String(e.code || e.errno || e.sqlState) : null;
  const message = e && e.message ? String(e.message) : null;
  const cleanMessage = message ? message.replace(/(mysql:\/\/)([^@]+)(@)/gi, '$1***$3') : null;
  return {
    code,
    message: cleanMessage ? cleanMessage.slice(0, 280) : null
  };
};

app.get('/api/health/db', async (req, res) => {
  try {
    await db.query('SELECT 1 as ok', []);
    return res.json({
      ok: true,
      hasDatabaseUrl: !!(process.env.DATABASE_URL || process.env.MYSQL_URL),
      sslMode: process.env.DB_SSL_MODE || null
    });
  } catch (e) {
    return res.status(500).json({
      ok: false,
      hasDatabaseUrl: !!(process.env.DATABASE_URL || process.env.MYSQL_URL),
      sslMode: process.env.DB_SSL_MODE || null,
      error: safeDbError(e)
    });
  }
});

const getDbConfigInfo = () => {
  const url = process.env.DATABASE_URL || process.env.MYSQL_URL;
  if (url) {
    try {
      const u = new URL(url);
      return {
        source: process.env.DATABASE_URL ? 'DATABASE_URL' : 'MYSQL_URL',
        host: u.hostname || null,
        port: u.port ? Number(u.port) : 3306,
        user: u.username ? decodeURIComponent(u.username) : null,
        database: (u.pathname || '').replace(/^\//, '') || null,
        hasPassword: !!u.password,
        passwordLength: u.password ? String(decodeURIComponent(u.password)).length : 0,
        sslModeFromUrl: (u.searchParams.get('ssl-mode') || u.searchParams.get('sslmode') || null)
      };
    } catch {
      return { source: process.env.DATABASE_URL ? 'DATABASE_URL' : 'MYSQL_URL', parseError: true };
    }
  }
  return {
    source: 'parts',
    host: process.env.DB_HOST || null,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : null,
    user: process.env.DB_USER || null,
    database: process.env.DB_NAME || null,
    hasPassword: !!process.env.DB_PASS,
    passwordLength: process.env.DB_PASS ? String(process.env.DB_PASS).length : 0
  };
};

app.get('/api/health/db/config', requireAdmin, (req, res) => {
  return res.json({
    ...getDbConfigInfo(),
    sslModeEnv: process.env.DB_SSL_MODE || null
  });
});

// ── TURN (retransmissão de vídeo quando a ligação direta falha: 4G/5G, routers restritivos) ──
// O openrelay.metered.ca foi desligado (o domínio aponta para 192.0.2.1), por isso já não é usado.
// Ordem: 1) Cloudflare TURN (CLOUDFLARE_TURN_KEY_ID + CLOUDFLARE_TURN_API_TOKEN)
//        2) servidor próprio, ex. coturn (TURN_URLS + TURN_USERNAME/TURN_CREDENTIAL ou TURN_USE_HMAC/TURN_SHARED_SECRET)
const TURN_TTL_SECONDS = 24 * 3600;
let cloudflareTurnCache = { servers: null, expiresAt: 0 };

const fetchCloudflareTurn = async () => {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID;
  const token = process.env.CLOUDFLARE_TURN_API_TOKEN;
  if (!keyId || !token) return null;
  // Reutiliza as credenciais até faltar 1h para expirarem
  if (cloudflareTurnCache.servers && Date.now() < cloudflareTurnCache.expiresAt) return cloudflareTurnCache.servers;
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TURN_TTL_SECONDS }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data = await r.json();
    const list = Array.isArray(data.iceServers) ? data.iceServers : (data.iceServers ? [data.iceServers] : []);
    const servers = list.filter((s) => s && s.urls);
    cloudflareTurnCache = { servers, expiresAt: Date.now() + (TURN_TTL_SECONDS - 3600) * 1000 };
    return servers;
  } catch (err) {
    console.error('[TURN] Cloudflare falhou:', err.message);
    return cloudflareTurnCache.servers; // credenciais antigas ainda podem ser válidas
  }
};

const buildCustomTurn = () => {
  const urls = String(process.env.TURN_URLS || '').split(',').map((u) => u.trim()).filter(Boolean);
  if (!urls.length) return [];
  let username;
  let credential;
  if (String(process.env.TURN_USE_HMAC || '').toLowerCase() === 'true' && process.env.TURN_SHARED_SECRET) {
    const expiresAt = Math.floor(Date.now() / 1000) + TURN_TTL_SECONDS;
    username = `${expiresAt}:${process.env.TURN_HMAC_IDENTITY || 'bafly'}`;
    credential = crypto.createHmac('sha1', process.env.TURN_SHARED_SECRET).update(username).digest('base64');
  } else {
    username = process.env.TURN_USERNAME;
    credential = process.env.TURN_CREDENTIAL;
  }
  if (!username || !credential) return [];
  return [{ urls, username, credential }];
};

const buildTurnIceServers = async () => {
  const cf = await fetchCloudflareTurn();
  if (cf && cf.length) return cf;
  const custom = buildCustomTurn();
  if (!custom.length) console.warn('[TURN] Sem servidor TURN configurado: chamadas entre redes móveis podem não ligar.');
  return custom;
};

app.get('/api/webrtc/ice', async (req, res) => {
  // Credenciais temporárias: não guardar em caches partilhadas
  res.set('Cache-Control', 'private, max-age=300');
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    ...(await buildTurnIceServers()),
  ];
  return res.json({ iceServers });
});



const geoCache = new Map();
const GEO_CACHE_MAX = 2000;

const normalizeIp = (ip) => {
  if (!ip) return null;
  const s = String(ip).trim();
  if (s.startsWith('::ffff:')) return s.slice(7);
  if (s === '::1') return '127.0.0.1';
  return s;
};

const getIpFromHeaders = (headers) => {
  const xff = headers['x-forwarded-for'];
  if (xff) {
    const first = String(xff).split(',')[0].trim();
    return normalizeIp(first);
  }
  return null;
};

const getIpFromRequest = (req) => {
  const fromHeader = getIpFromHeaders(req.headers || {});
  return fromHeader || normalizeIp(req.socket?.remoteAddress);
};

const isPrivateIp = (ip) => {
  const s = normalizeIp(ip);
  if (!s) return true;
  if (s === '127.0.0.1') return true;
  if (s.startsWith('10.')) return true;
  if (s.startsWith('192.168.')) return true;
  const m = s.match(/^172\.(\d+)\./);
  if (m) {
    const n = Number(m[1]);
    if (n >= 16 && n <= 31) return true;
  }
  return false;
};

const lookupGeoByIp = async (ip) => {
  const normalized = normalizeIp(ip);
  if (!normalized || isPrivateIp(normalized)) return null;
  const cached = geoCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const url = `https://ipwho.is/${encodeURIComponent(normalized)}?fields=success,country,country_code`;
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  const value = data && data.success && data.country_code
    ? { countryCode: String(data.country_code).toUpperCase(), countryName: data.country ? String(data.country) : null }
    : null;

  if (geoCache.size >= GEO_CACHE_MAX) geoCache.delete(geoCache.keys().next().value);
  geoCache.set(normalized, { value, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
  return value;
};

app.get('/api/geo/me', async (req, res) => {
  try {
    const ip = getIpFromRequest(req);
    const geo = await lookupGeoByIp(ip);
    return res.json({ countryCode: geo?.countryCode || null, countryName: geo?.countryName || null });
  } catch (e) {
    return res.json({ countryCode: null, countryName: null });
  }
});

// Queues for matchmaking
let queue = []; // { socket, gender, country, joinedAt }

// Stats tracking
const getOnlineCount = () => io.engine?.clientsCount ?? 0;
const getQueueSize = () => queue.filter((u) => u && u.socket && u.socket.connected && !u.socket.data?.inMatch).length;
const broadcastStatus = () => {
  io.emit('status', { onlineCount: getOnlineCount(), queueSize: getQueueSize() });
  io.emit('online_count', getOnlineCount());
};

const FLEX_MS = 3000;

app.get('/api/health/matchmaking', requireAdmin, (req, res) => {
  const now = Date.now();
  const items = queue.map((u) => ({
    gender: u.gender,
    country: u.country,
    waitMs: now - (u.joinedAt || now)
  }));

  const byCountry = items.reduce((acc, it) => {
    const k = it.country || 'Any';
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});

  return res.json({
    onlineCount: getOnlineCount(),
    queueSize: items.length,
    byCountry
  });
});

const canMatch = (a, b, now) => {
  const timeA = now - (a.joinedAt || now);
  const timeB = now - (b.joinedAt || now);
  const flexible = timeA > FLEX_MS || timeB > FLEX_MS;
  const genderMatch = flexible || a.gender === 'Any' || b.gender === 'Any' || a.gender === b.gender;
  const countryMatch = flexible || a.country === 'Any' || b.country === 'Any' || a.country === b.country;
  return genderMatch && countryMatch;
};

const attemptMatchAll = () => {
  if (queue.length < 2) return;
  const now = Date.now();
  queue = queue.filter((u) => u && u.socket && u.socket.connected);
  queue.sort((x, y) => (x.joinedAt || now) - (y.joinedAt || now));

  const used = new Set();
  const pairs = [];
  for (let i = 0; i < queue.length; i++) {
    if (used.has(i)) continue;
    for (let j = i + 1; j < queue.length; j++) {
      if (used.has(j)) continue;
      if (canMatch(queue[i], queue[j], now)) {
        used.add(i);
        used.add(j);
        pairs.push([queue[i], queue[j]]);
        break;
      }
    }
  }

  if (!pairs.length) return;

  const keep = [];
  for (let i = 0; i < queue.length; i++) {
    if (!used.has(i)) keep.push(queue[i]);
  }
  queue = keep;

  pairs.forEach(([user, otherUser]) => {
    const roomId = `room_${user.socket.id}_${otherUser.socket.id}`;
    user.socket.join(roomId);
    otherUser.socket.join(roomId);
    user.socket.data.inMatch = true;
    otherUser.socket.data.inMatch = true;
    user.socket.emit('matched', { role: 'caller', roomId, partnerGeo: otherUser.geo || null, selfGeo: user.geo || null, partnerSocketId: otherUser.socket.id });
    otherUser.socket.emit('matched', { role: 'callee', roomId, partnerGeo: user.geo || null, selfGeo: otherUser.geo || null, partnerSocketId: user.socket.id });
    db.query('INSERT INTO sessions (room_id, user1_id, user2_id) VALUES ($1, $2, $3)', [roomId, user.socket.id, otherUser.socket.id]).catch(() => {});
  });

  broadcastStatus();
};

setInterval(attemptMatchAll, 750);

io.on('connection', async (socket) => {
  broadcastStatus();

  // Rate limiting por socket para mensagens de chat
  let lastMessageAt = 0;

  socket.on('get_online_count', () => {
    socket.emit('online_count', getOnlineCount());
    socket.emit('status', { onlineCount: getOnlineCount(), queueSize: getQueueSize() });
  });
  try {
    const ip = getIpFromHeaders(socket.handshake?.headers || {}) || normalizeIp(socket.handshake?.address);
    const geo = await lookupGeoByIp(ip);
    socket.data.geo = geo || null;
  } catch (e) {
    socket.data.geo = null;
  }
  
  // Track online status in DB
  try {
    await db.query('INSERT INTO online_now (socket_id) VALUES ($1)', [socket.id]);
  } catch (e) {
    console.error("DB Online status error", e);
  }

  const removeFromQueue = () => {
    queue = queue.filter(u => u.socket.id !== socket.id);
    broadcastStatus();
  };

  const normalizeFilters = (data) => {
    const rawGender = data && typeof data.gender === 'string' ? data.gender : 'Any';
    const rawCountry = data && typeof data.country === 'string' ? data.country : 'Any';
    const gender = String(rawGender).trim() || 'Any';
    const c = String(rawCountry).trim() || 'Any';
    const country = c !== 'Any' && c.length === 2 ? c.toUpperCase() : c;
    return { gender, country };
  };

  socket.on('join_queue', async (data) => {
    // Check if banned
    const isBanned = await checkBan(socket);
    if (isBanned) return;

    if (socket.data?.inMatch) return;

    removeFromQueue();

    const { gender, country } = normalizeFilters(data);
    const newUser = {
      socket,
      gender,
      country,
      geo: socket.data.geo || null,
      joinedAt: Date.now(),
      matched: false
    };

    // Matchmaking logic
    findMatch(newUser);
  });

  const inRoom = (roomId) =>
    typeof roomId === 'string' && roomId.length < 120 && socket.rooms.has(roomId);

  socket.on('offer', (data) => {
    const { roomId, sdp } = data || {};
    if (!inRoom(roomId) || (typeof sdp !== 'string' && typeof sdp !== 'object')) return;
    socket.to(roomId).emit('offer', { sdp });
  });

  socket.on('answer', (data) => {
    const { roomId, sdp } = data || {};
    if (!inRoom(roomId) || (typeof sdp !== 'string' && typeof sdp !== 'object')) return;
    socket.to(roomId).emit('answer', { sdp });
  });

  socket.on('ice_candidate', (data) => {
    const { roomId, candidate } = data || {};
    if (!inRoom(roomId)) return;
    socket.to(roomId).emit('ice_candidate', { candidate });
  });

  socket.on('message', (data) => {
    const { roomId, text } = data || {};
    if (!inRoom(roomId) || typeof text !== 'string') return;
    const now = Date.now();
    if (now - lastMessageAt < 400) return; // max ~2,5 msgs/s
    lastMessageAt = now;
    const safe = text.slice(0, 500).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    socket.to(roomId).emit('message', { text: safe });
    db.query('INSERT INTO messages (room_id, text, sender_socket) VALUES ($1, $2, $3)', [roomId, safe, socket.id]).catch(console.error);
  });

  socket.on('camera_state', (data) => {
    const { roomId, enabled } = data || {};
    if (!inRoom(roomId)) return;
    socket.to(roomId).emit('camera_state', { enabled: !!enabled });
  });

  socket.on('mic_state', (data) => {
    const { roomId, enabled } = data || {};
    if (!inRoom(roomId)) return;
    socket.to(roomId).emit('mic_state', { enabled: !!enabled });
  });

  socket.on('request_ice_restart', (data) => {
    const { roomId } = data || {};
    if (!inRoom(roomId)) return;
    socket.to(roomId).emit('request_ice_restart');
  });

  socket.on('force_relay', (data) => {
    const { roomId } = data || {};
    if (!inRoom(roomId)) return;
    socket.to(roomId).emit('force_relay');
  });

  socket.on('next', () => {
    handleDisconnectFromRoom(socket);
    socket.data.inMatch = false;
    removeFromQueue();
    broadcastStatus();
    // User wants to find another match
    // Client should emit join_queue again after next
  });

  socket.on('disconnect', async () => {
    broadcastStatus();
    handleDisconnectFromRoom(socket);
    socket.data.inMatch = false;
    
    // Remove from DB online tracking
    try {
      await db.query('DELETE FROM online_now WHERE socket_id = $1', [socket.id]);
    } catch (e) {
      console.error("DB Online removal error", e);
    }
    
    // Remove from queue if present
    removeFromQueue();
  });

  function handleDisconnectFromRoom(socket) {
    const rooms = Array.from(socket.rooms);
    rooms.forEach(room => {
      if (room !== socket.id) {
        socket.to(room).emit('stranger_disconnected');
        socket.leave(room);
        socket.data.inMatch = false;
        
        // Update session in DB and daily stats
        db.query('UPDATE sessions SET ended_at = CURRENT_TIMESTAMP, end_reason = $1 WHERE room_id = $2 AND ended_at IS NULL', ['disconnected', room]).catch(console.error);
        db.query(db.isPostgres()
          ? `INSERT INTO stats_daily (date, total_sessions, avg_session_time)
             VALUES (CURRENT_DATE, 1, 0)
             ON CONFLICT (date) DO UPDATE SET total_sessions = stats_daily.total_sessions + 1`
          : `INSERT INTO stats_daily (date, total_sessions, avg_session_time)
             VALUES (CURDATE(), 1, 0)
             ON DUPLICATE KEY UPDATE total_sessions = total_sessions + 1`
        ).catch(console.error);
      }
    });
  }

  function findMatch(user) {
    const now = Date.now();
    
    // Look for a match in the queue
    const matchIndex = queue.findIndex(other => {
      if (other.socket.id === user.socket.id) return false;
      
      const timeInQueue = now - other.joinedAt;
      const isFlexible = timeInQueue > 3000;

      if (isFlexible) return true; // Match anything if they've been waiting > 10s

      // Match based on gender/country if specified
      const genderMatch = (user.gender === 'Any' || other.gender === 'Any' || user.gender === other.gender);
      const countryMatch = (user.country === 'Any' || other.country === 'Any' || user.country === other.country);
      
      return genderMatch && countryMatch;
    });

    if (matchIndex !== -1) {
      const otherUser = queue.splice(matchIndex, 1)[0];
      const roomId = `room_${user.socket.id}_${otherUser.socket.id}`;
      
      user.socket.join(roomId);
      otherUser.socket.join(roomId);

      user.socket.data.inMatch = true;
      otherUser.socket.data.inMatch = true;

      queue = queue.filter(u => u.socket.id !== user.socket.id && u.socket.id !== otherUser.socket.id);

      user.socket.emit('matched', { role: 'caller', roomId, partnerGeo: otherUser.geo || null, selfGeo: user.geo || null, partnerSocketId: otherUser.socket.id });
      otherUser.socket.emit('matched', { role: 'callee', roomId, partnerGeo: user.geo || null, selfGeo: otherUser.geo || null, partnerSocketId: user.socket.id });

      // Log session to DB
      db.query('INSERT INTO sessions (room_id, user1_id, user2_id) VALUES ($1, $2, $3)', [roomId, user.socket.id, otherUser.socket.id]).catch(console.error);
      broadcastStatus();
    } else {
      queue.push(user);
      user.socket.emit('waiting');
      broadcastStatus();
    }
  }
});

module.exports = app;
