export type Mark = 'X' | 'O' | '';
export type GameMode = 'bot' | 'pvp';
export type Difficulty = 'easy' | 'smart' | 'hard';
export type InkColor = 'black' | 'blue' | 'red';

export interface WinInfo {
  winner: 'X' | 'O';
  line: [number, number, number];
  lineIndex: number;
}

export const WIN_LINES: Array<[number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkWinner(board: Mark[]): WinInfo | null {
  for (let i = 0; i < WIN_LINES.length; i += 1) {
    const [a, b, c] = WIN_LINES[i];
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return {
        winner: board[a] as 'X' | 'O',
        line: [a, b, c],
        lineIndex: i,
      };
    }
  }
  return null;
}

export function isBoardFull(board: Mark[]): boolean {
  return board.every((cell) => cell !== '');
}

export function getEmptyIndices(board: Mark[]): number[] {
  const result: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    if (!board[i]) result.push(i);
  }
  return result;
}

function minimax(
  board: Mark[],
  depth: number,
  isMaximizing: boolean,
  alpha: number,
  beta: number,
): number {
  const win = checkWinner(board);
  if (win) {
    return win.winner === 'O' ? 10 - depth : depth - 10;
  }
  if (isBoardFull(board)) {
    return 0;
  }

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i += 1) {
      if (!board[i]) {
        board[i] = 'O';
        const score = minimax(board, depth + 1, false, alpha, beta);
        board[i] = '';
        if (score > best) best = score;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < 9; i += 1) {
    if (!board[i]) {
      board[i] = 'X';
      const score = minimax(board, depth + 1, true, alpha, beta);
      board[i] = '';
      if (score < best) best = score;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
  }
  return best;
}

function findImmediateWin(board: Mark[], mark: 'X' | 'O'): number | null {
  for (const [a, b, c] of WIN_LINES) {
    const vals = [board[a], board[b], board[c]];
    const markCount = vals.filter((v) => v === mark).length;
    const emptyCount = vals.filter((v) => v === '').length;
    if (markCount === 2 && emptyCount === 1) {
      if (!board[a]) return a;
      if (!board[b]) return b;
      return c;
    }
  }
  return null;
}

export function chooseBotMove(board: Mark[], difficulty: Difficulty): number {
  const empty = getEmptyIndices(board);
  if (empty.length === 0) return -1;

  if (difficulty === 'easy') {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  if (difficulty === 'smart') {
    // Win if possible, block if needed, take center, otherwise mix best & random
    const winNow = findImmediateWin(board, 'O');
    if (winNow !== null) return winNow;
    const block = findImmediateWin(board, 'X');
    if (block !== null) return block;
    if (!board[4] && Math.random() < 0.75) return 4;
    if (Math.random() < 0.35) {
      return empty[Math.floor(Math.random() * empty.length)];
    }
  }

  // Optimal minimax with slight tie-breaking randomness
  let bestScore = -Infinity;
  let candidates: number[] = [];
  const copy = [...board];
  for (const idx of empty) {
    copy[idx] = 'O';
    const score = minimax(copy, 0, false, -Infinity, Infinity);
    copy[idx] = '';
    if (score > bestScore) {
      bestScore = score;
      candidates = [idx];
    } else if (score === bestScore) {
      candidates.push(idx);
    }
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export const INK_STYLES: Record<
  InkColor,
  { label: string; stroke: string; swatch: string; winStroke: string }
> = {
  black: {
    label: 'Black',
    stroke: '#161412',
    swatch: '#161412',
    winStroke: '#B91C1C',
  },
  blue: {
    label: 'Blue',
    stroke: '#1D3E78',
    swatch: '#1D3E78',
    winStroke: '#B91C1C',
  },
  red: {
    label: 'Red',
    stroke: '#9E1B1B',
    swatch: '#9E1B1B',
    winStroke: '#161412',
  },
};
