const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/postgres");

/**
 * GameLog — stored in PostgreSQL.
 * Uses STRING instead of ENUM to avoid Sequelize alter:true ENUM bug.
 * Valid values are enforced in the application layer.
 *
 * mode:   "PVP" | "BOT"
 * result: "RED_WIN" | "YELLOW_WIN" | "DRAW" | "FORFEIT" | "IN_PROGRESS"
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
    // "PVP" | "BOT"
    mode: {
      type:      DataTypes.STRING(8),
      allowNull: false,
    },
    // [{ userID, username, disc, isBot }]
    players: {
      type:         DataTypes.JSONB,
      allowNull:    false,
      defaultValue: [],
    },
    // [{ playerID, column, row, disc, timestamp }]
    moveHistory: {
      type:         DataTypes.JSONB,
      defaultValue: [],
      field:        "move_history",
    },
    // Flat 42-element array: 0=empty, 1=RED, 2=YELLOW
    finalBoard: {
      type:         DataTypes.JSONB,
      defaultValue: [],
      field:        "final_board",
    },
    // "RED_WIN" | "YELLOW_WIN" | "DRAW" | "FORFEIT" | "IN_PROGRESS"
    result: {
      type:         DataTypes.STRING(16),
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
      { fields: ["game_id"],  unique: true },
      { fields: ["winner_id"] },
      { fields: ["result"] },
      { fields: ["started_at"] },
    ],
  }
);

module.exports = GameLog;