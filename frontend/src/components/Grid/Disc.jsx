import React from "react";
import { motion } from "framer-motion";

/**
 * Disc — renders a single game piece.
 * @param {"RED"|"YELLOW"} color
 * @param {boolean} animate - play drop animation
 * @param {boolean} isWin   - pulse glow if part of winning 4
 */
export default function Disc({ color, animate = false, isWin = false }) {
  const colorClass = color === "RED" ? "disc-red" : "disc-yellow";
  const glowVar    = color === "RED" ? "var(--glow-red)" : "var(--glow-yellow)";

  return (
    <motion.div
      className={`w-full h-full rounded-full ${colorClass} ${isWin ? "disc-win" : ""}`}
      style={isWin ? { "--glow-color": glowVar } : {}}
      initial={animate ? { y: -240, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={
        animate
          ? { type: "spring", stiffness: 400, damping: 22, duration: 0.35 }
          : {}
      }
    />
  );
}
