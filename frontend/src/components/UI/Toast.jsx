import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import useToastStore from "../../hooks/useToast";

const ICONS = {
  success: "✅",
  error:   "❌",
  warning: "⚠️",
  info:    "ℹ️",
};

const COLORS = {
  success: "border-green-500/40 bg-green-900/30",
  error:   "border-red-500/40   bg-red-900/30",
  warning: "border-yellow-500/40 bg-yellow-900/30",
  info:    "border-brand-500/40 bg-brand-900/30",
};

export default function ToastContainer() {
  const { toasts, remove } = useToastStore();

  return (
    <div className="fixed top-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            className={`
              pointer-events-auto flex items-center gap-3
              px-4 py-3 rounded-xl border backdrop-blur-md
              shadow-xl text-white text-sm font-body max-w-xs
              ${COLORS[t.type]}
            `}
            initial={{ opacity: 0, x: 60, scale: 0.9 }}
            animate={{ opacity: 1, x: 0,  scale: 1   }}
            exit={{    opacity: 0, x: 60, scale: 0.9  }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
          >
            <span className="text-base flex-shrink-0">{ICONS[t.type]}</span>
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              onClick={() => remove(t.id)}
              className="text-white/40 hover:text-white transition text-xs ml-1"
            >
              ✕
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
