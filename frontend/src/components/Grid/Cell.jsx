import React, { useState } from "react";
import Disc from "./Disc";

/**
 * Cell — a single slot in the board grid.
 * @param {0|1|2} value       - 0=empty, 1=RED, 2=YELLOW
 * @param {number} col
 * @param {boolean} isWin     - winning cell highlight
 * @param {boolean} animate   - disc drop animation
 * @param {boolean} hoverable
 * @param {function} onClick
 * @param {function} onHover
 */
export default function Cell({
  value, col, isWin = false, animate = false,
  hoverable = false, onClick, onHover,
}) {
  const [hovered, setHovered] = useState(false);

  const discColor = value === 1 ? "RED" : value === 2 ? "YELLOW" : null;

  return (
    <div
      className={`
        grid-cell w-12 h-12 md:w-14 md:h-14 cursor-pointer
        transition-all duration-150
        ${hoverable && hovered ? "ring-2 ring-white/20" : ""}
      `}
      onClick={() => onClick?.(col)}
      onMouseEnter={() => { setHovered(true);  onHover?.(col);  }}
      onMouseLeave={() => { setHovered(false); onHover?.(null); }}
    >
      {discColor && (
        <Disc color={discColor} animate={animate} isWin={isWin} />
      )}
    </div>
  );
}
