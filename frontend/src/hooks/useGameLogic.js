import { useState, useEffect, useCallback, useRef } from "react";
import { getSocket } from "./useSocket";
import useAuthStore from "../stores/authStore";
import { toast } from "./useToast";

const DISC = { 1: "RED", 2: "YELLOW" };

export function useGameLogic() {
  const user        = useAuthStore((s) => s.user);
  const refreshUser = useAuthStore((s) => s.refreshUser);

  const [gameState,    setGameState]    = useState(null);
  const [gameOver,     setGameOver]     = useState(null);
  const [messages,     setMessages]     = useState([]);
  const [inQueue,      setInQueue]      = useState(false);
  const [searching,    setSearching]    = useState(false); // full-screen searching overlay
  const [reconnect,    setReconnect]    = useState(null);
  const [animatingCol, setAnimatingCol] = useState(null);

  const reconnectIntervalRef = useRef(null);

  // ── Socket event handlers ─────────────────────────
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handlers = {
      gameStart: (state) => {
        setGameState(state);
        setGameOver(null);
        setMessages([]);
        setInQueue(false);
        setSearching(false);
        setReconnect(null);
        const opponentKey = Object.entries(state.players)
          .find(([, p]) => p.username !== user?.username)?.[1];
        const opponentName = opponentKey?.username || "opponent";
        toast.success(
          opponentKey?.isBot
            ? "🤖 Bot game starting!"
            : `⚔️ Matched with ${opponentName}!`
        );
      },

      gameState: (state) => {
        // Fired on reconnect / requestState — restore active game
        setGameState(state);
        setGameOver(null);
      },

      moveMade: ({ move, board, currentDisc }) => {
        setAnimatingCol(move.column);
        setTimeout(() => setAnimatingCol(null), 1200);
        setGameState((prev) =>
          prev ? { ...prev, board, currentDisc, moveCount: (prev.moveCount || 0) + 1 } : prev
        );
      },

      gameOver: (result) => {
        // Delay processing gameOver so the final disc drop animation (600ms)
        // finishes first — players get to see the winning piece land.
        setTimeout(() => {
          setGameOver(result);
          setGameState((prev) => prev ? { ...prev, status: "finished" } : prev);
          clearReconnectInterval();

          // Toast for result
          const { result: outcome, winnerID } = result;
          if (outcome === "DRAW") {
            toast.info("🤝 It's a draw!");
          } else if (winnerID === user?.id) {
            toast.success("🏆 You won!");
          } else if (outcome === "FORFEIT") {
            toast.warning("🏳️ Opponent forfeited — you win!");
          } else {
            toast.error("😞 You lost this one.");
          }

          // Refresh stats immediately so lobby shows updated wins/losses
          refreshUser();
        }, 1000); // wait for final disc to land and players to see it
      },

      queueJoined: () => {
        setInQueue(true);
        setSearching(true);
        toast.info("🔍 Looking for an opponent…");
      },

      queueCancelled: () => {
        setInQueue(false);
        setSearching(false);
        toast.info("Search cancelled.");
      },

      playerDisconnected: ({ username, reconnectWindowMs }) => {
        toast.warning(`⚠️ ${username} disconnected — ${reconnectWindowMs / 1000}s to reconnect`);
        let remaining = reconnectWindowMs;
        setReconnect({ username, timeLeftMs: remaining });
        reconnectIntervalRef.current = setInterval(() => {
          remaining -= 1000;
          if (remaining <= 0) {
            clearReconnectInterval();
            setReconnect(null);
          } else {
            setReconnect({ username, timeLeftMs: remaining });
          }
        }, 1000);
      },

      chatMessage: (msg) => setMessages((prev) => [...prev, msg]),

      error: ({ msg }) => toast.error(msg),
    };

    for (const [event, handler] of Object.entries(handlers)) {
      socket.on(event, handler);
    }

    // Restore active game on page refresh
    socket.emit("requestState");

    return () => {
      for (const [event, handler] of Object.entries(handlers)) {
        socket.off(event, handler);
      }
      clearReconnectInterval();
    };
  }, []);

  function clearReconnectInterval() {
    if (reconnectIntervalRef.current) {
      clearInterval(reconnectIntervalRef.current);
      reconnectIntervalRef.current = null;
    }
  }

  // ── Actions ───────────────────────────────────────
  const joinQueue = useCallback(() => {
    setSearching(true);
    getSocket()?.emit("joinQueue");
  }, []);

  const cancelQueue = useCallback(() => {
    setInQueue(false);
    setSearching(false);
    getSocket()?.emit("cancelQueue");
  }, []);

  const playVsBot = useCallback(() => {
    setSearching(true);
    getSocket()?.emit("playVsBot");
  }, []);

  const makeMove = useCallback((col) => {
    if (!gameState || gameOver) return;
    getSocket()?.emit("makeMove", { col });
  }, [gameState, gameOver]);

  const sendMessage = useCallback((message) => {
    getSocket()?.emit("sendMessage", { message });
  }, []);

  const leaveGame = useCallback(() => {
    setGameState(null);
    setGameOver(null);
    setMessages([]);
    setSearching(false);
    setInQueue(false);
  }, []);

  // ── Derived ───────────────────────────────────────
  const myDisc = gameState
    ? Object.entries(gameState.players).find(([, p]) => p.username === user?.username)?.[0]
    : null;

  const isMyTurn = gameState && myDisc
    ? String(gameState.currentDisc) === myDisc || DISC[gameState.currentDisc] === myDisc
    : false;

  return {
    gameState, gameOver, messages,
    inQueue, searching,
    reconnect, animatingCol,
    myDisc, isMyTurn,
    joinQueue, cancelQueue, playVsBot,
    makeMove, sendMessage, leaveGame,
  };
}