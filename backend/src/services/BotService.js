/**
 * BotService.js
 * Minimax algorithm (depth 4) with alpha-beta pruning and heuristic scoring.
 *
 * Score weights:
 *   +100  own 4-in-a-row  (win)
 *   +5    block opponent threat
 *   +2    center column bonus
 */

const {
  COLS, ROWS, EMPTY, RED, YELLOW,
  dropDisc,
  checkWin,
  isBoardFull,
  getValidColumns,
  isValidColumn,
} = require("./GameEngine");

const MAX_DEPTH = Number(process.env.BOT_MINIMAX_DEPTH) || 4;
const BOT_DISC  = YELLOW; // bot always plays yellow
const OPP_DISC  = RED;

// ── Deep-clone board ──────────────────────────────────
function cloneBoard(board) {
  return board.map((row) => [...row]);
}

// ── Heuristic: score a 4-cell window ─────────────────
function scoreWindow(window, disc) {
  const opp  = disc === YELLOW ? RED : YELLOW;
  const mine = window.filter((c) => c === disc).length;
  const oppC = window.filter((c) => c === opp).length;
  const empt = window.filter((c) => c === EMPTY).length;

  if (mine === 4)          return 100;
  if (mine === 3 && empt === 1) return  5;
  if (mine === 2 && empt === 2) return  2;
  if (oppC === 3 && empt === 1) return -5;  // block threat
  return 0;
}

// ── Heuristic: evaluate full board ───────────────────
function scoreBoard(board, disc) {
  let score = 0;

  // Center column preference (+2 per piece)
  const centerCol = Math.floor(COLS / 2);
  const centerArray = board.map((row) => row[centerCol]);
  score += centerArray.filter((c) => c === disc).length * 2;

  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      const win = [board[r][c], board[r][c+1], board[r][c+2], board[r][c+3]];
      score += scoreWindow(win, disc);
    }
  }

  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      const win = [board[r][c], board[r+1][c], board[r+2][c], board[r+3][c]];
      score += scoreWindow(win, disc);
    }
  }

  // Diagonal ↘
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      const win = [board[r][c], board[r+1][c+1], board[r+2][c+2], board[r+3][c+3]];
      score += scoreWindow(win, disc);
    }
  }

  // Diagonal ↗
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      const win = [board[r][c], board[r-1][c+1], board[r-2][c+2], board[r-3][c+3]];
      score += scoreWindow(win, disc);
    }
  }

  return score;
}

// ── Terminal node check ───────────────────────────────
function isTerminal(board) {
  return (
    checkWin(board, BOT_DISC) !== null ||
    checkWin(board, OPP_DISC) !== null ||
    isBoardFull(board)
  );
}

// ── Minimax with Alpha-Beta Pruning ───────────────────
/**
 * @param {number[][]} board
 * @param {number} depth   - remaining depth
 * @param {number} alpha
 * @param {number} beta
 * @param {boolean} maximising
 * @returns {{ score: number, col: number | null }}
 */
function minimax(board, depth, alpha, beta, maximising) {
  const validCols = getValidColumns(board);

  if (depth === 0 || isTerminal(board)) {
    if (isTerminal(board)) {
      if (checkWin(board, BOT_DISC)) return { score:  1_000_000, col: null };
      if (checkWin(board, OPP_DISC)) return { score: -1_000_000, col: null };
      return { score: 0, col: null }; // draw
    }
    return { score: scoreBoard(board, BOT_DISC), col: null };
  }

  // Prefer center columns (column order: 3,2,4,1,5,0,6)
  const orderedCols = [...validCols].sort(
    (a, b) => Math.abs(a - 3) - Math.abs(b - 3)
  );

  if (maximising) {
    let best = { score: -Infinity, col: orderedCols[0] };
    for (const col of orderedCols) {
      const clone = cloneBoard(board);
      dropDisc(clone, col, BOT_DISC);
      const { score } = minimax(clone, depth - 1, alpha, beta, false);
      if (score > best.score) best = { score, col };
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break; // β cut-off
    }
    return best;
  } else {
    let best = { score: +Infinity, col: orderedCols[0] };
    for (const col of orderedCols) {
      const clone = cloneBoard(board);
      dropDisc(clone, col, OPP_DISC);
      const { score } = minimax(clone, depth - 1, alpha, beta, true);
      if (score < best.score) best = { score, col };
      beta = Math.min(beta, score);
      if (alpha >= beta) break; // α cut-off
    }
    return best;
  }
}

// ── Public API ────────────────────────────────────────
/**
 * Compute the best column for the bot to play.
 * @param {number[][]} board - current game board
 * @returns {number} column index (0-6)
 */
function getBotMove(board) {
  // Sanity: if there are no valid columns, signal draw
  const valid = getValidColumns(board);
  if (valid.length === 0) return -1;

  const { col } = minimax(board, MAX_DEPTH, -Infinity, +Infinity, true);
  return col ?? valid[Math.floor(valid.length / 2)];
}

module.exports = { getBotMove, BOT_DISC, OPP_DISC };
