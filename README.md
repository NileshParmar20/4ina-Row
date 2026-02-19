# 4 In A Row — Real-Time Multiplayer Game

A production-grade real-time multiplayer **Connect Four** game built with Node.js, React, WebSockets, PostgreSQL, and Kafka. Players can compete against each other or face a competitive Minimax AI bot, with full matchmaking, reconnection logic, leaderboard, and decoupled analytics via Kafka.

**Live Demo:** http://34.100.250.119:4173

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Game Rules](#game-rules)
- [Project Structure](#project-structure)
- [Getting Started (Local)](#getting-started-local)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [API Reference](#api-reference)
- [Kafka Events](#kafka-events)
- [Analytics](#analytics)

---

## Features

- **Real-time 1v1 multiplayer** via WebSockets (Socket.io)
- **Competitive AI bot** using Minimax algorithm with alpha-beta pruning (Depth 4)
- **Smart matchmaking** — 10 second wait, then automatic bot fallback
- **30-second reconnection window** — disconnect mid-game and rejoin without forfeiting
- **Live leaderboard** — tracks wins per player, updates after every game
- **In-game chat** — real-time messaging between players during a match
- **Game analytics** via Kafka — average game duration, most frequent winners
- **Toast notifications** — real-time feedback for all game events
- **Fully Dockerized** — single command to run the entire stack

---

## Tech Stack

### Backend
| Technology | Purpose |
|-----------|---------|
| Node.js + Express | REST API server |
| Socket.io | Real-time WebSocket communication |
| PostgreSQL + Sequelize | User data, game logs, leaderboard |
| KafkaJS + Zookeeper | Event streaming for analytics |
| bcryptjs | Password hashing |
| jsonwebtoken | JWT authentication |

### Frontend
| Technology | Purpose |
|-----------|---------|
| React 18 + Vite | UI framework and build tool |
| Tailwind CSS v4 | Styling |
| Framer Motion | Animations |
| Zustand | State management |
| Axios | HTTP client |
| Socket.io-client | WebSocket connection |

### Infrastructure
| Technology | Purpose |
|-----------|---------|
| Docker + Docker Compose | Container orchestration |
| Zookeeper | Kafka coordination |
| Kafka | Event streaming |
| PostgreSQL 16 | Primary database |

---

## Architecture

```
┌─────────────────┐     WebSocket      ┌──────────────────┐
│                 │ ◄─────────────────► │                  │
│  React Frontend │                     │  Node.js Backend │
│  (Port 4173)    │ ◄── REST API ──────► │  (Port 3001)     │
│                 │                     │                  │
└─────────────────┘                     └────────┬─────────┘
                                                 │
                                    ┌────────────▼──────────┐
                                    │                       │
                              ┌─────▼──────┐   ┌───────────▼──┐
                              │ PostgreSQL  │   │ Kafka Broker │
                              │ (Port 5432) │   │ (Port 29092) │
                              └────────────┘   └──────┬───────┘
                                                      │
                                            ┌─────────▼────────┐
                                            │ Analytics Worker  │
                                            │ (Kafka Consumer)  │
                                            └──────────────────┘
```

**In-memory game state** is stored in Node.js `Map` objects for O(1) access — no Redis needed. Completed games are persisted to PostgreSQL with full move history stored as JSONB.

---

## Game Rules

- Board: **7 columns × 6 rows**
- Players take turns dropping discs into columns
- Disc falls to the lowest available row (gravity)
- **Win:** Connect 4 discs in a row — horizontally, vertically, or diagonally
- **Draw:** Board fills completely with no winner

---

## Project Structure

```
connect-four/
├── docker-compose.yml          # Orchestrates all 6 services
├── .env.template               # Environment variable template
│
├── backend/
│   ├── Dockerfile
│   ├── Dockerfile.worker       # Separate image for analytics worker
│   ├── package.json
│   └── src/
│       ├── app.js              # Express + Socket.io bootstrap
│       ├── config/
│       │   └── postgres.js     # Sequelize connection
│       ├── models/
│       │   ├── User.js         # User model (wins, losses, draws)
│       │   └── GameLog.js      # Game log model (JSONB move history)
│       ├── routes/
│       │   ├── auth.js         # Register, login, /me
│       │   ├── leaderboard.js  # Top players by win count
│       │   └── game.js         # Game history endpoints
│       ├── services/
│       │   ├── SocketService.js  # Matchmaking, game state, reconnection
│       │   ├── GameEngine.js     # Board logic, win detection
│       │   ├── BotService.js     # Minimax AI with alpha-beta pruning
│       │   └── KafkaService.js   # Event producer
│       ├── middleware/
│       │   └── auth.js           # JWT middleware
│       ├── utils/
│       │   └── logger.js         # Winston logger
│       └── analytics/
│           └── worker.js         # Kafka consumer — analytics tracking
│
└── frontend/
    ├── Dockerfile
    ├── server.js               # Zero-dependency static file server
    ├── package.json
    └── src/
        ├── App.jsx             # Router + auth guards + toast container
        ├── pages/
        │   ├── Login.jsx       # Register / Login
        │   ├── Lobby.jsx       # Matchmaking hub + stats
        │   ├── GameRoom.jsx    # Live game board + chat
        │   └── Leaderboard.jsx # Player rankings
        ├── components/
        │   ├── Grid/           # Board, Cell, Disc components
        │   ├── Chat/           # ChatWindow, Message
        │   └── UI/             # Button, Modal, Toast
        ├── hooks/
        │   ├── useSocket.js    # Singleton Socket.io connection
        │   ├── useGameLogic.js # All game state + socket events
        │   └── useToast.js     # Toast notification store
        └── stores/
            └── authStore.js    # Zustand auth store with refreshUser
```

---

## Getting Started (Local)

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop) installed and running

### Steps

**1. Clone the repository**
```bash
git clone https://github.com/YOURNAME/connect-four.git
cd connect-four
```

**2. Create your environment file**
```bash
cp .env.template .env
```

**3. Edit `.env` and set your passwords**
```env
POSTGRES_PASSWORD=your_password_here
JWT_SECRET=any_long_random_string_minimum_64_chars
```

**4. Run the full stack**
```bash
docker compose up --build
```

First run takes 5–8 minutes (downloads images, builds containers).

**5. Open the app**

| Service | URL |
|---------|-----|
| Game (Frontend) | http://localhost:4173 |
| Backend API | http://localhost:3001 |
| Health Check | http://localhost:3001/health |

**To stop:**
```bash
docker compose down
```

**To stop and wipe all data:**
```bash
docker compose down -v
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `development` |
| `BACKEND_PORT` | Backend port | `3001` |
| `FRONTEND_PORT` | Frontend port | `4173` |
| `VITE_API_URL` | Backend URL for browser | `http://localhost:3001` |
| `VITE_WS_URL` | WebSocket URL for browser | `http://localhost:3001` |
| `FRONTEND_URL` | Frontend origin (for CORS) | `http://localhost:4173` |
| `JWT_SECRET` | JWT signing secret (min 64 chars) | — |
| `JWT_EXPIRES_IN` | JWT expiry | `7d` |
| `POSTGRES_HOST` | PostgreSQL host | `postgres` |
| `POSTGRES_USER` | PostgreSQL username | — |
| `POSTGRES_PASSWORD` | PostgreSQL password | — |
| `POSTGRES_DB` | PostgreSQL database name | — |
| `KAFKA_BROKERS` | Kafka broker addresses | `kafka:29092` |
| `MATCHMAKING_TIMEOUT_MS` | Wait for opponent before bot | `10000` |
| `RECONNECT_TIMEOUT_MS` | Reconnection window | `30000` |
| `BOT_MINIMAX_DEPTH` | AI search depth | `4` |

---

## Deployment

### Deployed On

This project is deployed on **Google Cloud Compute Engine** (e2-standard-2, Mumbai region) running the full Docker stack.

**Live:** http://34.100.250.119:4173

### Deploy Your Own Instance

#### Requirements
- Linux server with minimum **4GB RAM** (Kafka + Zookeeper require ~768MB each)
- Docker and Docker Compose installed
- Ports `3001` and `4173` open in your firewall

#### Steps

**1. Install Docker on your server**
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
sudo apt install -y docker-compose-plugin git
newgrp docker
```

**2. Clone and configure**
```bash
git clone https://github.com/YOURNAME/connect-four.git
cd connect-four
cp .env.template .env
```

Edit `.env` — replace `YOUR_SERVER_IP` with your server's public IP:
```env
NODE_ENV=production
VITE_API_URL=http://YOUR_SERVER_IP:3001
VITE_WS_URL=http://YOUR_SERVER_IP:3001
FRONTEND_URL=http://YOUR_SERVER_IP:4173
JWT_SECRET=your_long_random_secret_here
POSTGRES_PASSWORD=your_strong_password
```

**3. Open firewall ports**
```bash
# Ubuntu firewall
sudo ufw allow 3001
sudo ufw allow 4173
sudo ufw enable
```

**4. Build and run**
```bash
docker compose up -d --build
```

**5. Verify**
```bash
docker compose ps              # all containers should show "Up"
curl http://localhost:3001/health  # returns {"status":"ok"}
```

#### Update After Code Changes
```bash
git pull
docker compose up -d --build
```

#### Free Hosting Options

| Platform | RAM | Cost | Notes |
|----------|-----|------|-------|
| Google Cloud | 8GB | $300 free credit | Debit card accepted in India |
| Oracle Cloud | 4GB | Free forever | Credit card required |
| GitHub Codespaces | 4GB | 60 hrs/month free | No card needed |

---

## API Reference

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/me` | Get current user stats |

### Leaderboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/leaderboard?limit=20&offset=0` | Top players by wins |

### Game

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/game/history` | Current user's game history |
| GET | `/api/game/:gameID` | Full game detail with move history |

### WebSocket Events

**Client → Server**

| Event | Payload | Description |
|-------|---------|-------------|
| `joinQueue` | — | Join PvP matchmaking |
| `cancelQueue` | — | Leave matchmaking queue |
| `playVsBot` | — | Start a bot game instantly |
| `makeMove` | `{ col }` | Drop disc in column |
| `sendMessage` | `{ message }` | Send chat message |
| `requestState` | — | Restore game after reconnect |

**Server → Client**

| Event | Payload | Description |
|-------|---------|-------------|
| `gameStart` | game state | Game has started |
| `moveMade` | `{ move, board, currentDisc }` | A move was played |
| `gameOver` | `{ result, winnerID, winCells }` | Game ended |
| `playerDisconnected` | `{ username, reconnectWindowMs }` | Opponent disconnected |
| `chatMessage` | `{ username, message }` | New chat message |
| `error` | `{ msg }` | Error occurred |

---

## Kafka Events

All game events are published to the `GAME_EVENTS` topic.

| Event | When fired | Key fields |
|-------|-----------|------------|
| `GAME_START` | Game begins | `gameID`, `mode`, `players` |
| `MOVE_MADE` | Each move | `gameID`, `move`, `currentDisc` |
| `GAME_END` | Game completes | `gameID`, `result`, `winnerID`, `durationMs`, `totalMoves` |
| `FORFEIT` | Player doesn't reconnect | `gameID`, `winnerID` |

---

## Analytics

The analytics worker (`src/analytics/worker.js`) is an independent Kafka consumer that tracks:

- **Average game duration** — computed using Welford's online algorithm, stored in the `game_metrics` PostgreSQL table. Updated after every completed game.
- **Most frequent winners** — read directly from the `users` table ordered by `win_count`. Logged to console after every game showing the top 5 players.

Analytics run in a separate Docker container completely decoupled from the game server — Kafka failure never affects gameplay.

---

## Bot — How It Works

The AI uses **Minimax with alpha-beta pruning** (depth 4):

- Evaluates all possible moves up to 4 turns ahead
- Alpha-beta pruning skips branches that can't affect the result — significantly faster than pure Minimax
- Heuristic scoring per 4-cell window:
  - `+100` — bot wins
  - `+5` — 3 bot discs + 1 empty (strong threat)
  - `+2` — 2 bot discs + 2 empty (developing)
  - `-5` — 3 opponent discs + 1 empty (must block)
- Centre column bias — prefers column 3 (strongest position statistically)
- Search order: `3, 2, 4, 1, 5, 0, 6` (centre-out for faster pruning)

The bot **always blocks** immediate opponent wins and **always takes** its own winning moves — it never plays randomly.