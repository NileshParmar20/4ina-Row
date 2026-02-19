/**
 * GameEngine.js
 * Pure, stateless game-logic utilities for 4-in-a-Row (7 cols × 6 rows).
 *
 * Board representation:
 *   - 2D array: board[row][col]  (row 0 = top, row 5 = bottom)
 *   - 0 = empty | 1 = RED | 2 = YELLOW
 */

const ROWS = 6;
const COLS = 7;
const EMPTY  = 0;
const RED    = 1;
const YELLOW = 2;

// ── Board Factory ─────────────────────────────────────
function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(EMPTY));
}

// ── Column Validation ─────────────────────────────────
function isValidColumn(board, col) {
  if (col < 0 || col >= COLS) return false;
  return board[0][col] === EMPTY; // top row must be free
}

// ── Drop Disc ─────────────────────────────────────────
/**
 * Places a disc in a column using gravity.
 * @returns {{ row: number, col: number } | null} placed position or null if full
 */
function dropDisc(board, col, disc) {
  if (!isValidColumn(board, col)) return null;

  for (let row = ROWS - 1; row >= 0; row--) {
    if (board[row][col] === EMPTY) {
      board[row][col] = disc;
      return { row, col };
    }
  }
  return null;
}

// ── Win Detection ─────────────────────────────────────
/**
 * Checks whether `disc` has 4 consecutive discs anywhere on the board.
 * Also returns the winning cells for UI highlighting.
 */
function checkWin(board, disc) {
  const directions = [
    [0, 1],   // horizontal →
    [1, 0],   // vertical   ↓
    [1, 1],   // diagonal   ↘
    [1, -1],  // diagonal   ↙
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== disc) continue;

      for (const [dr, dc] of directions) {
        const cells = [[r, c]];
        for (let i = 1; i < 4; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) break;
          if (board[nr][nc] !== disc) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return { winner: disc, cells };
      }
    }
  }
  return null;
}

// ── Draw Detection ────────────────────────────────────
function isBoardFull(board) {
  return board[0].every((cell) => cell !== EMPTY);
}

// ── Serialisation ─────────────────────────────────────
/** Flatten 2D board to 42-element 1D array (for Mongo storage) */
function flattenBoard(board) {
  return board.flat();
}

/** Restore 2D board from 1D array */
function inflateBoard(flat) {
  const board = [];
  for (let r = 0; r < ROWS; r++) {
    board.push(flat.slice(r * COLS, r * COLS + COLS));
  }
  return board;
}

// ── Valid Moves ───────────────────────────────────────
function getValidColumns(board) {
  return Array.from({ length: COLS }, (_, c) => c).filter((c) =>
    isValidColumn(board, c)
  );
}

module.exports = {
  ROWS, COLS, EMPTY, RED, YELLOW,
  createBoard,
  isValidColumn,
  dropDisc,
  checkWin,
  isBoardFull,
  flattenBoard,
  inflateBoard,
  getValidColumns,
};
