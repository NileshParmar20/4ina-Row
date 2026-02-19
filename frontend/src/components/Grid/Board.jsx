import React, { useState } from "react";
import Cell from "./Cell";

const ROWS = 6;
const COLS = 7;

/**
 * Board — renders the 7×6 game grid.
 *
 * @param {number[][]} board         - 2D board state
 * @param {number|null} animatingCol - column where last disc was dropped
 * @param {number[][]} winCells      - array of [row,col] winning positions
 * @param {boolean} interactive      - allow clicks
 * @param {function} onMove          - callback(col)
 */
export default function Board({
  board = [],
  animatingCol = null,
  winCells = [],
  interactive = false,
  onMove,
}) {
  const [hoverCol, setHoverCol] = useState(null);

  const winSet = new Set(winCells.map(([r, c]) => `${r},${c}`));

  // Find the row of the last dropped disc in animatingCol
  const lastDropRow = animatingCol !== null
    ? board.reduce((found, row, r) => {
        const cell = row?.[animatingCol];
        if (cell && cell !== 0) return r;
        return found;
      }, -1)
    : -1;

  return (
    <div
      className="
        relative select-none
        bg-gradient-to-br from-brand-800 to-brand-900
        p-3 md:p-4 rounded-3xl
        shadow-2xl shadow-brand-900/80
        border border-brand-700/40
      "
    >
      {/* Column hover indicator */}
      {interactive && hoverCol !== null && (
        <div
          className="absolute top-0 left-0 w-full h-full pointer-events-none"
          style={{ borderRadius: "inherit" }}
        >
          <div
            className="absolute top-2 bottom-2 rounded-xl bg-white/5 transition-all duration-100"
            style={{
              left: `calc(${hoverCol / COLS * 100}% + ${(hoverCol * 4) / COLS}px)`,
              width: `calc(${100 / COLS}% - 4px)`,
            }}
          />
        </div>
      )}

      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
      >
        {board.map((row, r) =>
          row.map((cell, c) => (
            <Cell
              key={`${r}-${c}`}
              value={cell}
              col={c}
              isWin={winSet.has(`${r},${c}`)}
              animate={c === animatingCol && r === lastDropRow}
              hoverable={interactive}
              onClick={interactive ? onMove : undefined}
              onHover={interactive ? setHoverCol : undefined}
            />
          ))
        )}
      </div>
    </div>
  );
}
