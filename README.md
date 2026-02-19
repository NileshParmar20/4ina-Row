# 🔴🟡 4 In A Row — Real-Time Multiplayer System

A production-grade, real-time 4-in-a-row game with multiplayer matchmaking, an AI bot, live event streaming via Kafka, and full analytics.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Browser                           │
│                  React + Vite + Tailwind CSS                    │
│         pages: Login │ Lobby │ GameRoom │ Leaderboard           │
└──────────────────────────┬──────────────────────────────────────┘
                           │  HTTP REST + WebSocket (Socket.io)
┌──────────────────────────▼──────────────────────────────────────┐
│                     Backend API (Node.js)                       │
│                                                                 │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │SocketService│  │  GameEngine  │  │     BotService        │  │
│  │             │  │  (7×6 Board) │  │  (Minimax α-β Depth4) │  │
│  │ • Matchmaking│ │  • dropDisc  │  │  • getBotMove()       │  │
│  │ • 30s Reconn│ │  • checkWin  │  │  • scoreBoard()       │  │
│  │ • Forfeit   │ │  • isFull    │  │  • +100/+5/+2 heur.  │  │
│  └─────────────┘  └──────────────┘  └───────────────────────┘  │
│                                                                 │
│  ┌────────────┐   ┌──────────────┐   ┌──────────────────────┐  │
│  │KafkaService│   │ Auth Routes  │   │  Leaderboard Route   │  │
│  │ • Produce  │   │ • /register  │   │  • Sorted by wins    │  │
│  │ GAME_EVENTS│   │ • /login     │   │  • Pagination        │  │
│  └────────────┘   │ • /me (JWT)  │   └──────────────────────┘  │
│                   └──────────────┘                              │
└─────────────────────────────────────────────────────────────────┘
         │ Kafka          │ Sequelize        │ Mongoose
┌────────▼──────┐  ┌──────▼────────┐  ┌─────▼───────────────────┐
│     Kafka     │  │  PostgreSQL   │  │        MongoDB          │
│  GAME_EVENTS  │  │  • users      │  │  • game_logs            │
│  topic        │  │    - id       │  │    - gameID             │
└────────┬──────┘  │    - username │  │    - finalBoard[42]     │
         │         │    - email    │  │    - moveHistory[]      │
┌────────▼──────┐  │    - password │  │    - durationMs        │
│  Analytics    │  │    - winCount │  │    - avgMoveTimeMs      │
│  Worker       │  │    - lossCount│  │  • daily_aggregates     │
│  (Consumer)   │  │    - drawCount│  └─────────────────────────┘
│               │  └───────────────┘
│ • GAME_END →  │
│   update logs │
│ • daily agg.  │
└───────────────┘
```

---

## Project Structure

```
4inrow/
├── docker-compose.yml          # Full orchestration
├── .env.template               # Environment config template
│
├── backend/
│   ├── Dockerfile              # API server image
│   ├── Dockerfile.worker       # Analytics consumer image
│   ├── package.json
│   └── src/
│       ├── app.js              # Express + Socket.io bootstrap
│       ├── config/
│       │   ├── postgres.js     # Sequelize connection
│       │   └── mongo.js        # Mongoose connection
│       ├── models/
│       │   ├── User.js         # PostgreSQL: users table
│       │   └── GameLog.js      # MongoDB: game_logs collection
│       ├── services/
│       │   ├── GameEngine.js   # Board logic & win detection (O(1) state)
│       │   ├── BotService.js   # Minimax depth-4 with α-β pruning
│       │   ├── SocketService.js# Matchmaking + reconnect + forfeit
│       │   └── KafkaService.js # Kafka producer for GAME_EVENTS
│       ├── analytics/
│       │   └── worker.js       # Kafka consumer & MongoDB updater
│       ├── middleware/
│       │   └── auth.js         # JWT middleware
│       ├── routes/
│       │   ├── auth.js         # POST /register /login GET /me
│       │   ├── leaderboard.js  # GET /leaderboard
│       │   └── game.js         # GET /game/history /game/:id
│       └── utils/
│           └── logger.js       # Winston structured logging
│
└── frontend/
    ├── Dockerfile              # Vite build → Nginx serve
    ├── nginx.conf              # SPA routing + proxy
    ├── vite.config.js
    ├── tailwind.config.js
    └── src/
        ├── App.jsx             # Router with auth guards
        ├── main.jsx
        ├── index.css           # Tailwind + design tokens
        ├── stores/
        │   └── authStore.js    # Zustand auth state
        ├── services/
        │   └── api.js          # Axios instance with JWT interceptor
        ├── hooks/
        │   ├── useSocket.js    # Singleton Socket.io connection
        │   └── useGameLogic.js # Full game state management hook
        ├── components/
        │   ├── Grid/
        │   │   ├── Board.jsx   # 7×6 interactive grid
        │   │   ├── Cell.jsx    # Individual slot with hover
        │   │   └── Disc.jsx    # Animated game piece (framer-motion)
        │   ├── Chat/
        │   │   ├── ChatWindow.jsx
        │   │   └── Message.jsx
        │   └── UI/
        │       ├── Button.jsx  # Multi-variant button
        │       └── Modal.jsx   # Win/Loss/Draw/Forfeit alerts
        └── pages/
            ├── Login.jsx       # Auth (login + register tabs)
            ├── Lobby.jsx       # Matchmaking + bot play + stats
            ├── GameRoom.jsx    # Live game with board + chat
            └── Leaderboard.jsx # Paginated win rankings
```

---

## Quick Start

### 1. Clone and configure

```bash
cp .env.template .env
# Edit .env — change all passwords and JWT_SECRET
```

### 2. Launch with Docker Compose

```bash
docker-compose up --build
```

Services will start in dependency order:
1. `zookeeper` → `kafka`
2. `postgres` + `mongodb`
3. `backend-api` (waits for all of the above)
4. `analytics-worker` (waits for kafka + mongodb)
5. `frontend-client` (waits for backend)

### 3. Access

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3001 |
| Health check | http://localhost:3001/health |

---

## Technical Deep-Dives

### GameEngine (`O(1)` state access)

```
Board: 2D array[6][7]  →  stored in-memory Map<gameID, GameState>
Win check: 4 directions × all cells = O(ROWS × COLS) = O(42) = O(1) effectively
```

Win detection scans all 4 directions (horizontal, vertical, both diagonals)
from every cell, returning both the winner and winning cell coordinates for
UI highlighting.

### Minimax Bot (Depth 4, Alpha-Beta Pruning)

```
Heuristic scoring per 4-cell window:
  +100  own 4-in-a-row  (terminal win)
  +5    3 own + 1 empty (strong threat)
  +2    2 own + 2 empty (developing)
  -5    3 opponent + 1 empty (must block)

Center column bias: +2 per disc in column 3 (statistically best opening)
Column search order: 3,2,4,1,5,0,6 (center-out for faster pruning)
```

### 30-Second Reconnect / Forfeit Flow

```
disconnect event
       │
       ▼
playerDisconnected emitted to room
       │
       ▼
setTimeout(30s) → stored in reconnectTimers Map
       │
       ├── User reconnects within 30s
       │         │
       │         ▼
       │   clearTimeout → rejoinGame()
       │   emit('gameState', currentBoard)
       │
       └── 30s expires
                 │
                 ▼
           forfeitGame()
           → Winner gets DB win increment (PostgreSQL)
           → GameLog updated (MongoDB)
           → 'gameOver' emitted to room
           → Kafka FORFEIT event published
```

### Kafka Event Flow

```
Backend (Producer)              Kafka              Analytics Worker (Consumer)
      │                       GAME_EVENTS                    │
      │── GAME_START ─────────────►│──────────────────────►  │ log
      │── MOVE_MADE ─────────────►│──────────────────────►  │ track
      │── GAME_END ──────────────►│──────────────────────►  │ update GameLog
      │── FORFEIT ───────────────►│──────────────────────►  │ update GameLog
                                  │                          │ update daily_aggregates
```

---

## API Reference

### Auth
| Method | Endpoint | Body | Response |
|--------|----------|------|----------|
| POST | `/api/auth/register` | `{username, email, password}` | `{token, user}` |
| POST | `/api/auth/login` | `{email, password}` | `{token, user}` |
| GET  | `/api/auth/me` | — | `{id, username, wins...}` |

### Game
| Method | Endpoint | Response |
|--------|----------|----------|
| GET | `/api/game/history` | `{games[], total}` |
| GET | `/api/game/:gameID` | Full GameLog with moveHistory |

### Leaderboard
| Method | Endpoint | Response |
|--------|----------|----------|
| GET | `/api/leaderboard?limit=20&offset=0` | `{leaderboard[], total}` |

### Socket.io Events

**Emit (client → server)**
| Event | Payload | Description |
|-------|---------|-------------|
| `joinQueue` | — | Join PvP matchmaking |
| `cancelQueue` | — | Leave queue |
| `playVsBot` | — | Start bot game immediately |
| `makeMove` | `{col: number}` | Place disc in column |
| `sendMessage` | `{message: string}` | Chat message |
| `requestState` | — | Re-sync board (after reconnect) |

**On (server → client)**
| Event | Payload | Description |
|-------|---------|-------------|
| `gameStart` | GameState | Match found, game begins |
| `gameState` | GameState | Current board (on reconnect) |
| `moveMade` | `{move, board, currentDisc}` | Disc placed |
| `gameOver` | `{result, winnerID, winCells}` | Game ended |
| `playerDisconnected` | `{username, reconnectWindowMs}` | Opponent left |
| `chatMessage` | `{from, message, timestamp}` | Chat received |
| `queueJoined` | `{position}` | In matchmaking queue |

---

## Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `JWT_SECRET` | 64+ char random string | `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | DB password | strong password |
| `MONGO_PASSWORD` | DB password | strong password |
| `KAFKA_BROKERS` | Kafka bootstrap | `kafka:29092` |
| `RECONNECT_TIMEOUT_MS` | Forfeit timer | `30000` |
| `MATCHMAKING_TIMEOUT_MS` | Bot fallback | `10000` |
| `BOT_MINIMAX_DEPTH` | AI difficulty | `4` (max ~6) |

---

## Development (without Docker)

```bash
# Start infra only
docker-compose up postgres mongodb kafka zookeeper -d

# Backend
cd backend && npm install && npm run dev

# Analytics worker (separate terminal)
cd backend && npm run worker

# Frontend
cd frontend && npm install && npm run dev
```
