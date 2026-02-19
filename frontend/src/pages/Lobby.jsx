import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import useAuthStore from "../stores/authStore";
import { useGameLogic } from "../hooks/useGameLogic";
import Button from "../components/UI/Button";

export default function Lobby() {
  const navigate = useNavigate();
  const user     = useAuthStore((s) => s.user);
  const logout   = useAuthStore((s) => s.logout);

  const {
    gameState, inQueue, searching,
    joinQueue, cancelQueue, playVsBot,
  } = useGameLogic();

  // Navigate when a game starts
  useEffect(() => {
    if (gameState) navigate("/game");
  }, [gameState]);

  return (
    <div className="min-h-screen starfield bg-brand-950 p-6">
      {/* ── Finding Player Overlay ───────────────────── */}
      <AnimatePresence>
        {searching && (
          <motion.div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-brand-950/95 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* Animated rings */}
            <div className="relative flex items-center justify-center mb-10">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full border border-brand-500/40"
                  animate={{ scale: [1, 2.5], opacity: [0.6, 0] }}
                  transition={{
                    duration: 2,
                    delay: i * 0.65,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                  style={{ width: 80, height: 80 }}
                />
              ))}
              <div className="w-20 h-20 rounded-full bg-brand-700/40 border border-brand-500/60 flex items-center justify-center text-4xl">
                {inQueue ? "⚔️" : "🤖"}
              </div>
            </div>

            <motion.h2
              className="text-3xl font-display font-bold text-white mb-3"
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              {inQueue ? "Finding Opponent…" : "Starting Bot Game…"}
            </motion.h2>

            <p className="text-white/40 text-sm mb-2">
              {inQueue
                ? "Searching for a player — bot fallback in 10s"
                : "Setting up the board"}
            </p>

            {/* Elapsed timer dots */}
            <div className="flex gap-1.5 mt-4 mb-8">
              {[0, 1, 2, 3, 4].map((i) => (
                <motion.div
                  key={i}
                  className="w-2 h-2 rounded-full bg-brand-400"
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 1, delay: i * 0.2, repeat: Infinity }}
                />
              ))}
            </div>

            {inQueue && (
              <Button variant="secondary" onClick={cancelQueue}>
                Cancel Search
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ──────────────────────────────────── */}
      <header className="flex items-center justify-between max-w-4xl mx-auto mb-12">
        <h1 className="text-2xl font-display font-bold text-white">
          4 <span className="text-brand-400">In A Row</span>
        </h1>
        <div className="flex items-center gap-4">
          <span className="text-white/50 text-sm font-body">
            Hey, <span className="text-white font-semibold">{user?.username}</span>
          </span>
          <button
            onClick={() => { logout(); navigate("/login"); }}
            className="text-white/40 hover:text-white text-sm transition"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* ── Main ────────────────────────────────────── */}
      <main className="max-w-2xl mx-auto">
        <motion.div
          className="text-center mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 className="text-5xl font-display font-bold text-white mb-3">
            Ready to play?
          </h2>
          <p className="text-white/40">
            Challenge a real opponent or face our Minimax AI bot
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-4 mb-8">
          {/* PvP */}
          <motion.div
            className="glass p-6 text-center"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="text-5xl mb-4">⚔️</div>
            <h3 className="text-xl font-display font-bold text-white mb-2">vs Player</h3>
            <p className="text-white/50 text-sm mb-5">
              Matched with a real opponent. Falls back to bot after 10s.
            </p>
            <Button onClick={joinQueue} size="lg" className="w-full" disabled={searching}>
              Find Match
            </Button>
          </motion.div>

          {/* Bot */}
          <motion.div
            className="glass p-6 text-center"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
          >
            <div className="text-5xl mb-4">🤖</div>
            <h3 className="text-xl font-display font-bold text-white mb-2">vs Bot</h3>
            <p className="text-white/50 text-sm mb-5">
              Face our Minimax AI — Depth 4 with alpha-beta pruning.
            </p>
            <Button onClick={playVsBot} variant="secondary" size="lg" className="w-full" disabled={searching}>
              Play vs Bot
            </Button>
          </motion.div>
        </div>

        <div className="flex justify-center gap-4">
          <Button variant="ghost" onClick={() => navigate("/leaderboard")}>
            🏆 Leaderboard
          </Button>
        </div>

        {/* Live stats — reads from store which refreshUser() updates after each game */}
        <motion.div
          className="mt-8 glass p-4 flex justify-around text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {[
            { label: "Wins",   value: user?.winCount  ?? 0, color: "text-green-400" },
            { label: "Losses", value: user?.lossCount ?? 0, color: "text-red-400"   },
            { label: "Draws",  value: user?.drawCount ?? 0, color: "text-brand-300" },
          ].map(({ label, value, color }) => (
            <div key={label}>
              <div className={`text-3xl font-display font-bold ${color}`}>{value}</div>
              <div className="text-white/40 text-xs mt-0.5">{label}</div>
            </div>
          ))}
        </motion.div>
      </main>
    </div>
  );
}