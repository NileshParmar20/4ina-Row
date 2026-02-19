/**
 * analytics/worker.js
 *
 * Kafka consumer — reads GAME_EVENTS, writes to PostgreSQL.
 * Tracks:
 *   - Average game duration  (game_metrics table, Welford online algorithm)
 *   - Most frequent winners  (queried from users table)
 */

require("dotenv").config();
process.env.KAFKAJS_NO_PARTITIONER_WARNING = "1";

const { Kafka, Partitioners, logLevel } = require("kafkajs");
const { Pool }   = require("pg");
const logger     = require("../utils/logger");

// ── PostgreSQL connection ─────────────────────────────
const pool = new Pool({
  host:     process.env.POSTGRES_HOST     || "localhost",
  port:     Number(process.env.POSTGRES_PORT) || 5432,
  user:     process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  max:      5,
  idleTimeoutMillis: 30_000,
});

async function connectPostgres() {
  // Test connection
  const client = await pool.connect();
  client.release();
  logger.info("[Worker] PostgreSQL connected");

  // Ensure game_metrics table exists (tracks avg duration)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS game_metrics (
      key         VARCHAR(64) PRIMARY KEY,
      value_float DOUBLE PRECISION NOT NULL DEFAULT 0,
      count       INTEGER          NOT NULL DEFAULT 0,
      updated_at  TIMESTAMPTZ      NOT NULL DEFAULT NOW()
    )
  `);
  logger.info("[Worker] game_metrics table ready");
}

// ── Kafka ─────────────────────────────────────────────
const kafka = new Kafka({
  clientId: "4inrow-analytics-worker",
  brokers:  (process.env.KAFKA_BROKERS || "kafka:29092").split(","),
  logLevel: logLevel.WARN,
  sasl: process.env.KAFKA_SASL_USERNAME ? {
    mechanism: "scram-sha-256",
    username:  process.env.KAFKA_SASL_USERNAME,
    password:  process.env.KAFKA_SASL_PASSWORD,
  } : undefined,
  ssl: !!process.env.KAFKA_SASL_USERNAME,
  retry: { retries: 15, initialRetryTime: 500, multiplier: 2 },
});

const consumer = kafka.consumer({
  groupId:           process.env.KAFKA_GROUP_ID || "4inrow-analytics-group",
  sessionTimeout:    30_000,
  heartbeatInterval: 3_000,
});

// ── Metric: Average game duration ─────────────────────
// Uses Welford's online algorithm — no need to load all records.
// newAvg = prevAvg + (x - prevAvg) / newCount
async function trackAvgDuration(durationMs) {
  if (!durationMs || durationMs <= 0) return;

  const { rows } = await pool.query(
    `SELECT value_float, count FROM game_metrics WHERE key = 'avg_duration_ms'`
  );

  const prevAvg = rows[0]?.value_float || 0;
  const count   = (rows[0]?.count || 0) + 1;
  const newAvg  = prevAvg + (durationMs - prevAvg) / count;

  await pool.query(
    `INSERT INTO game_metrics (key, value_float, count, updated_at)
     VALUES ('avg_duration_ms', $1, $2, NOW())
     ON CONFLICT (key) DO UPDATE
       SET value_float = $1, count = $2, updated_at = NOW()`,
    [newAvg, count]
  );
}

// ── Metric: Most frequent winners ────────────────────
// Already tracked in the users table via win_count.
// This just reads and logs the top 5.
async function logTopWinners() {
  const { rows } = await pool.query(
    `SELECT username, win_count
     FROM users
     WHERE win_count > 0
     ORDER BY win_count DESC
     LIMIT 5`
  );

  if (rows.length === 0) return;
  logger.info("[Analytics] 🏆 Most Frequent Winners:");
  rows.forEach((r, i) =>
    logger.info(`  ${i + 1}. ${r.username} — ${r.win_count} wins`)
  );
}

// ── Metric: Log avg duration ──────────────────────────
async function logAvgDuration() {
  const { rows } = await pool.query(
    `SELECT value_float, count FROM game_metrics WHERE key = 'avg_duration_ms'`
  );
  if (!rows[0]) return;
  const secs = Math.round(rows[0].value_float / 1000);
  logger.info(`[Analytics] ⏱  Avg game duration: ${secs}s (over ${rows[0].count} games)`);
}

// ── Update game_log row in Postgres ──────────────────
async function updateGameLog(gameID, fields) {
  // Build SET clause dynamically from fields object
  const keys   = Object.keys(fields);
  const values = Object.values(fields);
  const set    = keys.map((k, i) => `"${k}" = $${i + 1}`).join(", ");

  await pool.query(
    `UPDATE game_logs SET ${set} WHERE game_id = $${keys.length + 1}`,
    [...values, gameID]
  );
}

// ── Event processors ──────────────────────────────────
const processors = {
  GAME_START: async (payload) => {
    logger.debug(`[Worker] GAME_START: ${payload.gameID} mode=${payload.mode}`);
  },

  MOVE_MADE: async (payload) => {
    logger.debug(`[Worker] MOVE_MADE: ${payload.gameID} col=${payload.move?.column}`);
  },

  GAME_END: async (payload) => {
    const { gameID, result, winnerID, durationMs, totalMoves } = payload;
    const avgMoveTimeMs = totalMoves > 0 ? Math.round(durationMs / totalMoves) : 0;

    // 1. Update the game_logs row
    await updateGameLog(gameID, {
      result,
      winner_id:        winnerID || null,
      duration_ms:      durationMs,
      total_moves:      totalMoves,
      avg_move_time_ms: avgMoveTimeMs,
      ended_at:         new Date().toISOString(),
      kafka_processed:  true,
    });

    // 2. Track analytics metrics
    await trackAvgDuration(durationMs);

    logger.info(
      `[Worker] GAME_END: ${gameID} → ${result} | ` +
      `duration: ${Math.round(durationMs / 1000)}s | moves: ${totalMoves}`
    );

    // 3. Log aggregated metrics after every completed game
    await logAvgDuration();
    await logTopWinners();
  },

  FORFEIT: async (payload) => {
    await updateGameLog(payload.gameID, {
      result:          "FORFEIT",
      kafka_processed: true,
    });
    logger.info(`[Worker] FORFEIT: ${payload.gameID}`);
  },
};

// ── Main ──────────────────────────────────────────────
async function run() {
  await connectPostgres();
  await consumer.connect();
  logger.info("[Worker] Kafka consumer connected");

  const topic = process.env.KAFKA_TOPIC_GAME_EVENTS || "GAME_EVENTS";
  await consumer.subscribe({ topic, fromBeginning: false });

  await consumer.run({
    eachMessage: async ({ message }) => {
      let parsed;
      try {
        parsed = JSON.parse(message.value.toString());
      } catch {
        logger.warn("[Worker] Failed to parse Kafka message");
        return;
      }

      const { eventType, ...payload } = parsed;
      const processor = processors[eventType];
      if (!processor) return;

      try {
        await processor(payload);
      } catch (err) {
        logger.error(`[Worker] Error processing ${eventType}`, { err });
      }
    },
  });
}

// ── Graceful shutdown ─────────────────────────────────
async function shutdown(signal) {
  logger.info(`[Worker] Shutting down on ${signal}…`);
  try {
    await consumer.disconnect();
    await pool.end();
  } finally {
    process.exit(0);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT",  () => shutdown("SIGINT"));

run().catch((err) => {
  logger.error("[Worker] Fatal error", { err });
  process.exit(1);
});