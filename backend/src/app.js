require("dotenv").config();

const express   = require("express");
const http      = require("http");
const cors      = require("cors");
const helmet    = require("helmet");
const rateLimit = require("express-rate-limit");

const logger        = require("./utils/logger");
const { sequelize } = require("./config/postgres");

// ── Import ALL models before sequelize.sync() ─────────
// This ensures Sequelize registers every table before syncing.
require("./models/User");
require("./models/GameLog");

const { initKafkaProducer } = require("./services/KafkaService");
const SocketService          = require("./services/SocketService");

// ── Routes ────────────────────────────────────────────
const authRoutes        = require("./routes/auth");
const leaderboardRoutes = require("./routes/leaderboard");
const gameRoutes        = require("./routes/game");

const app    = express();
const server = http.createServer(app);

// ── CORS ──────────────────────────────────────────────
const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.VITE_API_URL,
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
}));

// ── Middleware ────────────────────────────────────────
app.use(helmet());
app.use(express.json());
app.use(
  rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 900_000,
    max:      Number(process.env.RATE_LIMIT_MAX)        || 100,
    standardHeaders: true,
    legacyHeaders:   false,
  })
);

// ── Routes ────────────────────────────────────────────
app.use("/api/auth",        authRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/game",        gameRoutes);

app.get("/health", (_req, res) =>
  res.json({ status: "ok", ts: new Date().toISOString() })
);

// ── Bootstrap ─────────────────────────────────────────
async function bootstrap() {
  try {
    await sequelize.authenticate();
    // alter:true adds new columns/tables without dropping existing data
    await sequelize.sync({ alter: true });
    logger.info("PostgreSQL connected and synced (Users + GameLogs)");

    await initKafkaProducer();
    logger.info("Kafka producer ready");

    SocketService.init(server);
    logger.info("Socket.io initialised");

    const PORT = process.env.BACKEND_PORT || 3001;
    server.listen(PORT, () =>
      logger.info(`Backend listening on port ${PORT}`)
    );
  } catch (err) {
    logger.error("Bootstrap failed", { err });
    process.exit(1);
  }
}

bootstrap();

module.exports = { app, server };