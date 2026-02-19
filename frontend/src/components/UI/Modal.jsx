import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Button from "./Button";

const RESULT_CONFIG = {
  RED_WIN:    { emoji: "🔴", label: "Red Wins!",    gradient: "from-red-800/80 to-brand-900/95"   },
  YELLOW_WIN: { emoji: "🟡", label: "Yellow Wins!", gradient: "from-yellow-800/80 to-brand-900/95" },
  DRAW:       { emoji: "🤝", label: "It's a Draw!", gradient: "from-brand-800/80 to-brand-900/95"  },
  FORFEIT:    { emoji: "🏳️", label: "Forfeit!",     gradient: "from-gray-800/80 to-brand-900/95"   },
};

export default function Modal({
  open,
  result,        // 'RED_WIN' | 'YELLOW_WIN' | 'DRAW' | 'FORFEIT'
  winnerName,
  isWinner,
  onPlayAgain,
  onGoLobby,
  onClose,
}) {
  const cfg = RESULT_CONFIG[result] || RESULT_CONFIG.DRAW;

  // Close on Escape
  useEffect(() => {
    function handle(e) { if (e.key === "Escape") onClose?.(); }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            className={`
              relative z-10 w-full max-w-sm rounded-3xl overflow-hidden
              bg-gradient-to-br ${cfg.gradient}
              border border-white/10 shadow-2xl
            `}
            initial={{ scale: 0.8, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
          >
            <div className="p-8 text-center">
              <motion.div
                className="text-7xl mb-4"
                animate={{ scale: [1, 1.2, 1], rotate: [0, -5, 5, 0] }}
                transition={{ delay: 0.3, duration: 0.6 }}
              >
                {cfg.emoji}
              </motion.div>

              <h2 className="text-3xl font-display font-bold text-white mb-2">
                {cfg.label}
              </h2>

              {winnerName && (
                <p className="text-white/70 text-sm mb-1">
                  {isWinner ? "🎉 You won!" : `${winnerName} takes the victory`}
                </p>
              )}

              <div className="mt-6 flex flex-col gap-3">
                <Button onClick={onPlayAgain} size="lg" className="w-full">
                  Play Again
                </Button>
                <Button onClick={onGoLobby} variant="secondary" size="lg" className="w-full">
                  Back to Lobby
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
