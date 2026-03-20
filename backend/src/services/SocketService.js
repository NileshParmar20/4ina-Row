/**
 * SocketService.js
 *
 * Responsibilities:
 *  - Matchmaking queue with 10s bot-fallback timer
 *  - In-memory game state (O(1) access via Map)
 *  - 30s reconnect / forfeit logic
 *  - Socket.io rooms for private chat
 *  - Kafka event publishing per game action
 */

const { Server }    = require("socket.io");
const { v4: uuid }  = require("uuid");
const logger        = require("../utils/logger");
const GameEngine    = require("./GameEngine");
const { getBotMove, BOT_DISC } = require("./BotService");
const { publishEvent }         = require("./KafkaService");
const User    = require("../models/User");
const GameLog = require("../models/GameLog");

// ── In-memory stores ──────────────────────────────────
/** gameID → GameState */
const activeGames = new Map();

/** userID → { socketID, gameID } */
const userSockets = new Map();

/** userID → timeout handle (30s reconnect timer) */
const reconnectTimers = new Map();

/** Matchmaking queue: [{ socketID, userID, username }] */
const matchmakingQueue = [];

/** userID → matchmaking timeout handle */
const matchmakingTimers = new Map();

const RECONNECT_MS    = Number(process.env.RECONNECT_TIMEOUT_MS) || 30_000;
const MATCHMAKING_MS  = Number(process.env.MATCHMAKING_TIMEOUT_MS) || 10_000;

// ── Game state factory ────────────────────────────────
function createGameState({ gameID, playerRed, playerYellow, mode }) {
  return {
    gameID,
    mode,           // 'PVP' | 'BOT'
    board:          GameEngine.createBoard(),
    currentDisc:    GameEngine.RED, // RED always goes first
    players: {
      [GameEngine.RED]:    playerRed,    // { userID, username, socketID, isBot }
      [GameEngine.YELLOW]: playerYellow,
    },
    moveHistory:  [],
    startedAt:    Date.now(),
    status:       "active", // active | finished
  };
}

// ── Helpers ───────────────────────────────────────────
function getRoomID(gameID) { return `Room_${gameID}`; }

function opponentDisc(disc) {
  return disc === GameEngine.RED ? GameEngine.YELLOW : GameEngine.RED;
}

function getIO() { return _io; }

let _io = null;

// ── Bootstrap ─────────────────────────────────────────
function init(httpServer) {
  _io = new Server(httpServer, {
    cors: { origin: process.env.FRONTEND_URL || "*", methods: ["GET", "POST"] },
    pingTimeout:  60_000,
    pingInterval: 25_000,
  });

  _io.use(authMiddleware);
  _io.on("connection", onConnection);

  return _io;
}

// ── Auth middleware ───────────────────────────────────
async function authMiddleware(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("AUTH_MISSING"));

    const jwt = require("jsonwebtoken");
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findByPk(payload.id);
    if (!user) return next(new Error("AUTH_INVALID"));

    socket.user = { id: user.id, username: user.username };
    next();
  } catch {
    next(new Error("AUTH_FAILED"));
  }
}

// ── Connection handler ────────────────────────────────
function onConnection(socket) {
  const { id: userID, username } = socket.user;
  logger.info(`Socket connected: ${username} (${socket.id})`);

  // Track socket for this user
  userSockets.set(userID, { socketID: socket.id, gameID: null });

  // Cancel any pending reconnect timer
  if (reconnectTimers.has(userID)) {
    clearTimeout(reconnectTimers.get(userID));
    reconnectTimers.delete(userID);
    // Re-sync game state if still active
    const prevEntry = userSockets.get(userID);
    if (prevEntry?.gameID) {
      rejoinGame(socket, prevEntry.gameID);
    }
  }

  // ── Event listeners ───────────────────────────────
  socket.on("joinQueue",     () => handleJoinQueue(socket));
  socket.on("cancelQueue",   () => handleCancelQueue(socket));
  socket.on("playVsBot",     () => handlePlayVsBot(socket));
  socket.on("makeMove",      (data) => handleMakeMove(socket, data));
  socket.on("sendMessage",   (data) => handleChat(socket, data));
  socket.on("requestState",  () => handleRequestState(socket));
  socket.on("disconnect",    ()     => handleDisconnect(socket));
}

// ── Reconnect / state sync ────────────────────────────
function rejoinGame(socket, gameID) {
  const game = activeGames.get(gameID);
  if (!game || game.status !== "active") return;

  const { id: userID } = socket.user;
  userSockets.set(userID, { socketID: socket.id, gameID });
  socket.join(getRoomID(gameID));

  socket.emit("gameState", sanitiseState(game));
  logger.info(`${socket.user.username} rejoined game ${gameID}`);
}

function handleRequestState(socket) {
  const entry = userSockets.get(socket.user.id);
  if (entry?.gameID) rejoinGame(socket, entry.gameID);
}

// ── Matchmaking ───────────────────────────────────────
function handleJoinQueue(socket) {
  const { id: userID, username } = socket.user;

  // Prevent double-queueing
  if (matchmakingQueue.find((e) => e.userID === userID)) return;

  const entry = { socketID: socket.id, userID, username };
  matchmakingQueue.push(entry);
  socket.emit("queueJoined", { position: matchmakingQueue.length });

  logger.info(`${username} joined matchmaking queue (size: ${matchmakingQueue.length})`);

  if (matchmakingQueue.length >= 2) {
    const p1 = matchmakingQueue.shift();
    const p2 = matchmakingQueue.shift();
    clearMatchmakingTimer(p1.userID);
    clearMatchmakingTimer(p2.userID);
    startPVPGame(p1, p2);
  } else {
    // Start 10s fallback timer → bot game
    const timer = setTimeout(() => {
      const idx = matchmakingQueue.findIndex((e) => e.userID === userID);
      if (idx !== -1) {
        matchmakingQueue.splice(idx, 1);
        const p1Socket = _io.sockets.sockets.get(entry.socketID);
        if (p1Socket) startBotGame(p1Socket);
      }
    }, MATCHMAKING_MS);
    matchmakingTimers.set(userID, timer);
  }
}

function handleCancelQueue(socket) {
  const { id: userID } = socket.user;
  const idx = matchmakingQueue.findIndex((e) => e.userID === userID);
  if (idx !== -1) matchmakingQueue.splice(idx, 1);
  clearMatchmakingTimer(userID);
  socket.emit("queueCancelled");
}

function clearMatchmakingTimer(userID) {
  if (matchmakingTimers.has(userID)) {
    clearTimeout(matchmakingTimers.get(userID));
    matchmakingTimers.delete(userID);
  }
}

// ── Start Games ───────────────────────────────────────
function startPVPGame(p1, p2) {
  const gameID = uuid();
  const game   = createGameState({
    gameID,
    mode:         "PVP",
    playerRed:    { userID: p1.userID, username: p1.username, socketID: p1.socketID, isBot: false },
    playerYellow: { userID: p2.userID, username: p2.username, socketID: p2.socketID, isBot: false },
  });

  activeGames.set(gameID, game);
  userSockets.set(p1.userID, { socketID: p1.socketID, gameID });
  userSockets.set(p2.userID, { socketID: p2.socketID, gameID });

  const room = getRoomID(gameID);
  const s1   = _io.sockets.sockets.get(p1.socketID);
  const s2   = _io.sockets.sockets.get(p2.socketID);
  s1?.join(room);
  s2?.join(room);

  _io.to(room).emit("gameStart", sanitiseState(game));
  publishEvent("GAME_START", { gameID, mode: "PVP", players: [p1.userID, p2.userID] });
  persistGameLog(game);

  logger.info(`PVP game started: ${gameID} (${p1.username} vs ${p2.username})`);
}

function handlePlayVsBot(socket) {
  startBotGame(socket);
}

function startBotGame(socket) {
  const { id: userID, username } = socket.user;
  const gameID = uuid();
  const botID  = `BOT_${gameID}`;

  const game = createGameState({
    gameID,
    mode:         "BOT",
    playerRed:    { userID, username, socketID: socket.id, isBot: false },
    playerYellow: { userID: botID, username: "Bot Minnie", socketID: null, isBot: true },
  });

  activeGames.set(gameID, game);
  userSockets.set(userID, { socketID: socket.id, gameID });

  socket.join(getRoomID(gameID));
  socket.emit("gameStart", sanitiseState(game));
  publishEvent("GAME_START", { gameID, mode: "BOT", players: [userID, botID] });
  persistGameLog(game);

  logger.info(`BOT game started: ${gameID} for ${username}`);
}

// ── Move handling ─────────────────────────────────────
function handleMakeMove(socket, { col }) {
  const { id: userID } = socket.user;
  const entry = userSockets.get(userID);
  if (!entry?.gameID) return socket.emit("error", { msg: "Not in a game" });

  const game = activeGames.get(entry.gameID);
  if (!game || game.status !== "active") return;

  const playerDisc = Object.entries(game.players).find(
    ([, p]) => p.userID === userID
  )?.[0];
  if (!playerDisc) return;

  // Enforce turn order
  if (Number(playerDisc) !== game.currentDisc) {
    return socket.emit("error", { msg: "Not your turn" });
  }

  applyMove(game, col, Number(playerDisc));
}

function applyMove(game, col, disc) {
  const position = GameEngine.dropDisc(game.board, col, disc);
  if (!position) return; // invalid column

  const move = {
    playerID:  game.players[disc].userID,
    column:    col,
    row:       position.row,
    disc:      disc === GameEngine.RED ? "RED" : "YELLOW",
    timestamp: new Date(),
  };
  game.moveHistory.push(move);

  publishEvent("MOVE_MADE", {
    gameID: game.gameID,
    move,
    boardFlat: GameEngine.flattenBoard(game.board),
  });

  // Check win
  const winResult = GameEngine.checkWin(game.board, disc);
  if (winResult) {
    // Emit the final move first so clients animate the disc landing,
    // then delay gameOver so players can see the winning piece before the modal.
    _io.to(getRoomID(game.gameID)).emit("moveMade", {
      move,
      board:       game.board,
      currentDisc: game.currentDisc,
    });
    setTimeout(() => finishGame(game, disc, "WIN", winResult.cells), 1800);
    return;
  }

  // Check draw
  if (GameEngine.isBoardFull(game.board)) {
    _io.to(getRoomID(game.gameID)).emit("moveMade", {
      move,
      board:       game.board,
      currentDisc: game.currentDisc,
    });
    setTimeout(() => finishGame(game, null, "DRAW", []), 1800);
    return;
  }

  // Switch turn
  game.currentDisc = opponentDisc(disc);
  _io.to(getRoomID(game.gameID)).emit("moveMade", {
    move,
    board:       game.board,
    currentDisc: game.currentDisc,
  });

  // Bot turn?
  if (game.mode === "BOT" && game.players[game.currentDisc].isBot) {
    setTimeout(() => botPlay(game), 400); // slight delay for UX
  }
}

function botPlay(game) {
  if (game.status !== "active") return;
  const col = getBotMove(game.board);
  if (col === -1) return;
  applyMove(game, col, BOT_DISC);
}

// ── Game resolution ───────────────────────────────────
async function finishGame(game, winnerDisc, reason, winCells) {
  game.status = "finished";

  const winnerID = winnerDisc ? game.players[winnerDisc].userID : null;
  const loserDisc = winnerDisc ? opponentDisc(winnerDisc) : null;
  const loserID   = loserDisc  ? game.players[loserDisc].userID  : null;

  const discToStr = (d) => (d === GameEngine.RED ? "RED_WIN" : "YELLOW_WIN");
  const result    = reason === "DRAW" ? "DRAW"
                  : reason === "FORFEIT" ? "FORFEIT"
                  : discToStr(winnerDisc);

  const payload = {
    gameID:    game.gameID,
    result,
    winnerID,
    winCells,
    durationMs: Date.now() - game.startedAt,
  };

  _io.to(getRoomID(game.gameID)).emit("gameOver", payload);

  const winnerUsername = winnerDisc
    ? game.players[winnerDisc]?.username || null
    : null;

  publishEvent("GAME_END", {
    gameID:    game.gameID,
    result,
    winnerID,
    winnerUsername,
    durationMs: payload.durationMs,
    totalMoves: game.moveHistory.length,
  });

  // Update PostgreSQL stats (skip bots)
  try {
    if (winnerID && !winnerID.startsWith("BOT_")) {
      await User.increment({ winCount:  1 }, { where: { id: winnerID } });
    }
    if (loserID && !loserID.startsWith("BOT_")) {
      await User.increment({ lossCount: 1 }, { where: { id: loserID } });
    }
    if (reason === "DRAW") {
      for (const [, p] of Object.entries(game.players)) {
        if (!p.isBot) {
          await User.increment({ drawCount: 1 }, { where: { id: p.userID } });
        }
      }
    }
  } catch (err) {
    logger.error("Failed to update user stats", { err });
  }

  // Update MongoDB log
  await updateGameLog(game, result, winnerID, payload.durationMs);

  // Cleanup after a delay (allow clients to read final state)
  setTimeout(() => activeGames.delete(game.gameID), 60_000);
}

// ── Forfeit ───────────────────────────────────────────
async function forfeitGame(gameID, forfeitingUserID) {
  const game = activeGames.get(gameID);
  if (!game || game.status !== "active") return;

  // The other player wins
  const winnerDisc = Object.entries(game.players).find(
    ([, p]) => p.userID !== forfeitingUserID
  )?.[0];

  await finishGame(game, winnerDisc ? Number(winnerDisc) : null, "FORFEIT", []);
  logger.info(`Game ${gameID} forfeited by ${forfeitingUserID}`);
}

// ── Disconnect ────────────────────────────────────────
function handleDisconnect(socket) {
  const { id: userID, username } = socket.user;
  logger.info(`Socket disconnected: ${username}`);

  const entry = userSockets.get(userID);
  if (!entry?.gameID) {
    userSockets.delete(userID);
    return;
  }

  const { gameID } = entry;
  const game = activeGames.get(gameID);

  if (game && game.status === "active") {
    _io.to(getRoomID(gameID)).emit("playerDisconnected", {
      userID,
      username,
      reconnectWindowMs: RECONNECT_MS,
    });

    // Start 30s forfeit timer
    const timer = setTimeout(async () => {
      reconnectTimers.delete(userID);
      userSockets.delete(userID);
      await forfeitGame(gameID, userID);
    }, RECONNECT_MS);

    reconnectTimers.set(userID, timer);
  }
}

// ── Chat ──────────────────────────────────────────────
function handleChat(socket, { message }) {
  const entry = userSockets.get(socket.user.id);
  if (!entry?.gameID) return;

  const clean = String(message).trim().slice(0, 256);
  if (!clean) return;

  _io.to(getRoomID(entry.gameID)).emit("chatMessage", {
    from:      socket.user.username,
    message:   clean,
    timestamp: new Date().toISOString(),
  });
}

// ── PostgreSQL GameLog helpers ────────────────────────
async function persistGameLog(game) {
  try {
    const redPlayer    = game.players[GameEngine.RED];
    const yellowPlayer = game.players[GameEngine.YELLOW];

    await GameLog.create({
      gameID:  game.gameID,
      roomID:  getRoomID(game.gameID),
      mode:    game.mode,
      // Stored as JSONB array
      players: [
        { userID: redPlayer.userID,    username: redPlayer.username,    disc: "RED",    isBot: redPlayer.isBot },
        { userID: yellowPlayer.userID, username: yellowPlayer.username, disc: "YELLOW", isBot: yellowPlayer.isBot },
      ],
      result:    "IN_PROGRESS",
      startedAt: new Date(game.startedAt),
    });
  } catch (err) {
    logger.error("GameLog persist failed", { err });
  }
}

async function updateGameLog(game, result, winnerID, durationMs) {
  try {
    const totalMoves  = game.moveHistory.length;
    const avgMoveTime = totalMoves > 0 ? Math.round(durationMs / totalMoves) : 0;

    // Sequelize update — equivalent to Mongoose findOneAndUpdate
    await GameLog.update(
      {
        finalBoard:    GameEngine.flattenBoard(game.board),
        moveHistory:   game.moveHistory,
        result,
        winnerID:      winnerID || null,
        durationMs,
        totalMoves,
        avgMoveTimeMs: avgMoveTime,
        endedAt:       new Date(),
      },
      { where: { gameID: game.gameID } }
    );
  } catch (err) {
    logger.error("GameLog update failed", { err });
  }
}

// ── Sanitise game state for clients ──────────────────
function sanitiseState(game) {
  return {
    gameID:      game.gameID,
    mode:        game.mode,
    board:       game.board,
    currentDisc: game.currentDisc,
    players: {
      RED:    { username: game.players[GameEngine.RED].username,    isBot: game.players[GameEngine.RED].isBot },
      YELLOW: { username: game.players[GameEngine.YELLOW].username, isBot: game.players[GameEngine.YELLOW].isBot },
    },
    moveCount: game.moveHistory.length,
    startedAt: game.startedAt,
  };
}

module.exports = { init, activeGames, userSockets };