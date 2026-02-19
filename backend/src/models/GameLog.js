const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/postgres");

/**
 * GameLog — stored in PostgreSQL using JSONB columns for arrays.
 *
 * players      JSONB  — [{ userID, username, disc, isBot }]
 * moveHistory  JSONB  — [{ playerID, column, row, disc, timestamp }]
 * finalBoard   JSONB  — flat 42-element array, 0=empty 1=RED 2=YELLOW
 */
const GameLog = sequelize.define(
  "GameLog",
  {
    id: {
      type:         DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey:   true,
    },
    gameID: {
      type:      DataTypes.STRING,
      allowNull: false,
      unique:    true,
      field:     "game_id",
    },
    roomID: {
      type:      DataTypes.STRING,
      allowNull: false,
      field:     "room_id",
    },
    mode: {
      type:      DataTypes.ENUM("PVP", "BOT"),
      allowNull: false,
    },
    // Array of player objects — stored as JSONB
    players: {
      type:         DataTypes.JSONB,
      allowNull:    false,
      defaultValue: [],
    },
    // Full move-by-move history — stored as JSONB
    moveHistory: {
      type:         DataTypes.JSONB,
      defaultValue: [],
      field:        "move_history",
    },
    // Flat 42-element board snapshot — stored as JSONB
    finalBoard: {
      type:         DataTypes.JSONB,
      defaultValue: [],
      field:        "final_board",
    },
    result: {
      type:         DataTypes.ENUM("RED_WIN", "YELLOW_WIN", "DRAW", "FORFEIT", "IN_PROGRESS"),
      defaultValue: "IN_PROGRESS",
    },
    winnerID: {
      type:      DataTypes.STRING,
      allowNull: true,
      field:     "winner_id",
    },
    durationMs: {
      type:         DataTypes.INTEGER,
      defaultValue: 0,
      field:        "duration_ms",
    },
    totalMoves: {
      type:         DataTypes.INTEGER,
      defaultValue: 0,
      field:        "total_moves",
    },
    avgMoveTimeMs: {
      type:         DataTypes.INTEGER,
      defaultValue: 0,
      field:        "avg_move_time_ms",
    },
    startedAt: {
      type:         DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field:        "started_at",
    },
    endedAt: {
      type:      DataTypes.DATE,
      allowNull: true,
      field:     "ended_at",
    },
    kafkaProcessed: {
      type:         DataTypes.BOOLEAN,
      defaultValue: false,
      field:        "kafka_processed",
    },
  },
  {
    tableName:   "game_logs",
    timestamps:  true,
    underscored: true,
    indexes: [
      { fields: ["game_id"], unique: true },
      { fields: ["winner_id"] },
      { fields: ["result"] },
      { fields: ["started_at"] },
    ],
  }
);

module.exports = GameLog;