import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import useAuthStore from "../stores/authStore";
import { useGameLogic } from "../hooks/useGameLogic";
import Board from "../components/Grid/Board";
import ChatWindow from "../components/Chat/ChatWindow";
import Modal from "../components/UI/Modal";
import Button from "../components/UI/Button";

const DISC_NUM = { "1": "RED", "2": "YELLOW", RED: "RED", YELLOW: "YELLOW" };

export default function GameRoom() {
  const navigate = useNavigate();
  const user     = useAuthStore((s) => s.user);
  const {
    gameState, gameOver, messages,
    animatingCol, myDisc, isMyTurn,
    makeMove, sendMessage, leaveGame, reconnect,
  } = useGameLogic();

  const [showModal, setShowModal] = useState(false);
  const [winCells,  setWinCells]  = useState([]);

  // ── Fix: don't redirect immediately on mount ─────
  // GameRoom mounts before the socket responds to requestState.
  // Only redirect if we've waited long enough AND still have no game.
  const mountedAt   = useRef(Date.now());
  const hadGameRef  = useRef(false);

  useEffect(() => {
    if (gameState || gameOver) {
      hadGameRef.current = true;
    }
    if (!gameState && !gameOver) {
      // If we never had a game and it's been >2s since mount → go to lobby
      const waited = Date.now() - mountedAt.current;
      if (hadGameRef.current || waited > 2000) {
        navigate("/lobby");
      }
    }
  }, [gameState, gameOver]);

  useEffect(() => {
    if (gameOver) {
      setWinCells(gameOver.winCells || []);
      setTimeout(() => setShowModal(true), 600);
    }
  }, [gameOver]);

  // Show loading spinner while waiting for socket to restore state
  if (!gameState && !gameOver) {
    return (
      <div className="min-h-screen bg-brand-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/40 text-sm">Restoring game…</p>
        </div>
      </div>
    );
  }

  const board       = gameState?.board || [];
  const currentDisc = DISC_NUM[String(gameState?.currentDisc)] || "RED";
  const players     = gameState?.players || {};
  const myDiscLabel = myDisc ? DISC_NUM[myDisc] : null;

  const winnerID   = gameOver?.winnerID;
  const isWinner   = winnerID === user?.id;
  const winnerName = winnerID
    ? Object.values(players).find((p) => p.username)?.username
    : null;

  function handleLeave() {
    leaveGame();
    navigate("/lobby");
  }

  return (
    <div className="min-h-screen bg-brand-950 starfield p-4 md:p-6">
      {/* Glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/3 w-[500px] h-[500px] rounded-full bg-brand-800/15 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full bg-red-900/10 blur-3xl" />
      </div>

      <div className="relative max-w-5xl mx-auto">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={handleLeave}>← Leave</Button>
            <span className="text-white/30">|</span>
            <span className="text-white/50 text-sm font-mono">
              {gameState?.mode === "BOT" ? "🤖 vs Bot" : "⚔️ PvP"}
              &nbsp;·&nbsp;Move #{gameState?.moveCount ?? 0}
            </span>
          </div>

          {!gameOver && (
            <AnimatePresence mode="wait">
              <motion.div
                key={currentDisc}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl glass ${isMyTurn ? "border-brand-500/50" : ""}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                <span>{currentDisc === "RED" ? "🔴" : "🟡"}</span>
                <span className="text-sm font-display font-semibold text-white">
                  {isMyTurn
                    ? "Your turn"
                    : `${players[currentDisc === "RED" ? "1" : "2"]?.username || currentDisc}'s turn`}
                </span>
              </motion.div>
            </AnimatePresence>
          )}
        </header>

        {/* Layout */}
        <div className="flex flex-col lg:flex-row gap-6 items-start justify-center">
          {/* Players */}
          <div className="lg:w-40 flex lg:flex-col gap-3">
            <PlayerCard
              name={players["1"]?.username || players["RED"]?.username || "Red"}
              disc="RED"
              isActive={!gameOver && currentDisc === "RED"}
              isMe={myDiscLabel === "RED"}
            />
            <PlayerCard
              name={players["2"]?.username || players["YELLOW"]?.username || "Yellow"}
              disc="YELLOW"
              isActive={!gameOver && currentDisc === "YELLOW"}
              isMe={myDiscLabel === "YELLOW"}
              isBot={players["2"]?.isBot || players["YELLOW"]?.isBot}
            />
          </div>

          {/* Board */}
          <div className="flex-shrink-0">
            <Board
              board={board}
              animatingCol={animatingCol}
              winCells={winCells}
              interactive={isMyTurn && !gameOver}
              onMove={makeMove}
            />

            <AnimatePresence>
              {reconnect && (
                <motion.div
                  className="mt-3 glass px-4 py-3 text-center"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <p className="text-yellow-400 text-sm font-display">
                    ⏳ {reconnect.username} disconnected —{" "}
                    {Math.ceil(reconnect.timeLeftMs / 1000)}s to reconnect
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Chat */}
          <div className="w-full lg:w-64">
            <ChatWindow messages={messages} onSend={sendMessage} disabled={!!gameOver} />
          </div>
        </div>
      </div>

      <Modal
        open={showModal}
        result={gameOver?.result}
        winnerName={winnerName}
        isWinner={isWinner}
        onPlayAgain={() => { setShowModal(false); leaveGame(); navigate("/lobby"); }}
        onGoLobby={handleLeave}
        onClose={() => setShowModal(false)}
      />
    </div>
  );
}

function PlayerCard({ name, disc, isActive, isMe, isBot = false }) {
  const emoji = disc === "RED" ? "🔴" : "🟡";
  return (
    <motion.div
      className={`
        glass p-3 lg:p-4 rounded-2xl text-center flex-1 lg:flex-none
        transition-all duration-300
        ${isActive ? "border-brand-500/60 shadow-lg shadow-brand-900/50" : ""}
      `}
      animate={{ scale: isActive ? 1.03 : 1 }}
    >
      <div className="text-2xl mb-1">{isBot ? "🤖" : emoji}</div>
      <p className="text-white text-sm font-display font-semibold truncate">
        {name} {isMe && <span className="text-brand-400 text-xs">(you)</span>}
      </p>
      {isActive && (
        <span className="inline-block mt-1 text-xs text-brand-300 font-mono">thinking…</span>
      )}
    </motion.div>
  );
}