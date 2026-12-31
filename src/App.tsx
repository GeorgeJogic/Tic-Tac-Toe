import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';
import {
  chooseBotMove,
  checkWinner,
  INK_STYLES,
  isBoardFull,
  type Difficulty,
  type GameMode,
  type InkColor,
  type Mark,
  type WinInfo,
} from './lib/gameLogic';
import { cellCenter, GRID_PATHS, O_PATHS, WIN_SLASH_PATHS, X_PATHS } from './lib/markerPaths';
import { soundFx } from './lib/sound';

const BASE_PHOTO_SRC = `${import.meta.env.BASE_URL}src/assets/images/clean_forehead_base_1798721303839.jpg`;
const SCORE_STORAGE_KEY = 'forehead-xo-scores-v1';
const BOARD_TRANSFORM =
  'translate(-50%, -50%) perspective(440px) rotateX(11deg) rotateY(-3deg) rotate(-5.2deg)';

interface Scores {
  X: number;
  O: number;
  draws: number;
}

interface TapRipple {
  id: number;
  cell: number;
}

interface ConfettiPiece {
  id: number;
  left: string;
  symbol: 'X' | 'O' | 'dot';
  color: string;
  size: number;
  driftX: string;
  spinDeg: string;
  dur: string;
  delay: string;
}

const DEFAULT_SCORES: Scores = { X: 0, O: 0, draws: 0 };

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function loadScores(): Scores {
  try {
    const raw = window.localStorage.getItem(SCORE_STORAGE_KEY);
    if (!raw) return DEFAULT_SCORES;
    const parsed = JSON.parse(raw) as Partial<Scores>;
    return {
      X: sanitizeCount(parsed.X),
      O: sanitizeCount(parsed.O),
      draws: sanitizeCount(parsed.draws),
    };
  } catch {
    return DEFAULT_SCORES;
  }
}

function buildConfetti(winner: 'X' | 'O', inkStroke: string): ConfettiPiece[] {
  const palette =
    winner === 'X'
      ? ['#F59E0B', '#EF4444', '#F8FAFC', inkStroke, '#FACC15']
      : ['#38BDF8', '#F43F5E', '#F8FAFC', inkStroke, '#34D399'];
  return Array.from({ length: 24 }, (_, idx) => {
    const symbolRoll = idx % 3;
    const spread = 6 + (idx / 23) * 86;
    return {
      id: idx,
      left: `${spread.toFixed(1)}%`,
      symbol: symbolRoll === 0 ? 'X' : symbolRoll === 1 ? 'O' : 'dot',
      color: palette[idx % palette.length],
      size: 10 + (idx % 4) * 3,
      driftX: `${((idx % 2 === 0 ? 1 : -1) * (18 + ((idx * 7) % 42))).toFixed(0)}px`,
      spinDeg: `${(idx % 2 === 0 ? 1 : -1) * (240 + ((idx * 37) % 280))}deg`,
      dur: `${(1.8 + (idx % 5) * 0.25).toFixed(2)}s`,
      delay: `${((idx % 6) * 0.08).toFixed(2)}s`,
    };
  });
}

export default function App() {
  const [board, setBoard] = useState<Mark[]>(() => Array<Mark>(9).fill(''));
  const [history, setHistory] = useState<number[]>([]);
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [mode, setMode] = useState<GameMode>('bot');
  const [difficulty, setDifficulty] = useState<Difficulty>('smart');
  const [inkColor, setInkColor] = useState<InkColor>('black');
  const [soundOn, setSoundOn] = useState(true);
  const [scores, setScores] = useState<Scores>(() => loadScores());
  const [hoveredCell, setHoveredCell] = useState<number | null>(null);
  const [roundKey, setRoundKey] = useState(1);
  const [botThinking, setBotThinking] = useState(false);
  const [ripples, setRipples] = useState<TapRipple[]>([]);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);
  const [savingSnap, setSavingSnap] = useState(false);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [baseFailed, setBaseFailed] = useState(false);

  const boardRef = useRef<Mark[]>(board);
  const botTimerRef = useRef<number | null>(null);
  const rippleTimersRef = useRef<number[]>([]);
  const rippleIdRef = useRef(0);
  const recordedOutcomeRef = useRef(false);

  boardRef.current = board;

  const winInfo: WinInfo | null = useMemo(() => checkWinner(board), [board]);
  const isDraw = useMemo(() => !winInfo && isBoardFull(board), [winInfo, board]);
  const gameOver = Boolean(winInfo) || isDraw;
  const ink = INK_STYLES[inkColor];

  useEffect(() => {
    soundFx.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(scores));
    } catch {
      // Ignore storage quota errors
    }
  }, [scores]);

  // Clear pending timers on unmount
  useEffect(() => {
    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
      }
      rippleTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      rippleTimersRef.current = [];
    };
  }, []);

  // Trigger outcome effects once per finished round
  useEffect(() => {
    if (recordedOutcomeRef.current) return;
    if (winInfo) {
      recordedOutcomeRef.current = true;
      setScores((prev) => ({ ...prev, [winInfo.winner]: prev[winInfo.winner] + 1 }));
      setConfetti(buildConfetti(winInfo.winner, ink.stroke));
      if (mode === 'bot' && winInfo.winner === 'O') {
        soundFx.playLose();
      } else {
        soundFx.playWin();
      }
    } else if (isDraw) {
      recordedOutcomeRef.current = true;
      setScores((prev) => ({ ...prev, draws: prev.draws + 1 }));
      soundFx.playDraw();
    }
  }, [winInfo, isDraw, mode, ink.stroke]);

  const spawnRipple = useCallback((cell: number) => {
    const id = (rippleIdRef.current += 1);
    setRipples((prev) => [...prev, { id, cell }]);
    const timerId = window.setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item.id !== id));
      rippleTimersRef.current = rippleTimersRef.current.filter((t) => t !== timerId);
    }, 450);
    rippleTimersRef.current.push(timerId);
  }, []);

  const placeMark = useCallback(
    (index: number, mark: 'X' | 'O'): boolean => {
      const current = boardRef.current;
      if (index < 0 || index > 8 || current[index] !== '') return false;
      if (checkWinner(current) || isBoardFull(current)) return false;

      const next = [...current];
      next[index] = mark;
      boardRef.current = next;

      setBoard(next);
      setHistory((prev) => [...prev, index]);
      setTurn(mark === 'X' ? 'O' : 'X');
      spawnRipple(index);
      if (mark === 'X') {
        soundFx.playDrawX();
      } else {
        soundFx.playDrawO();
      }
      return true;
    },
    [spawnRipple],
  );

  // Bot turn automation
  useEffect(() => {
    if (mode !== 'bot' || turn !== 'O' || gameOver) {
      setBotThinking(false);
      return;
    }

    setBotThinking(true);
    const delay = difficulty === 'easy' ? 420 : difficulty === 'smart' ? 540 : 620;
    botTimerRef.current = window.setTimeout(() => {
      const move = chooseBotMove(boardRef.current, difficulty);
      setBotThinking(false);
      if (move >= 0) {
        placeMark(move, 'O');
      }
    }, delay);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [mode, turn, gameOver, board, difficulty, placeMark]);

  const resetRound = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    rippleTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    rippleTimersRef.current = [];

    const emptyBoard = Array<Mark>(9).fill('');
    boardRef.current = emptyBoard;
    recordedOutcomeRef.current = false;

    setBoard(emptyBoard);
    setHistory([]);
    setTurn('X');
    setBotThinking(false);
    setRipples([]);
    setConfetti([]);
    setHoveredCell(null);
    setSnapError(null);
    setRoundKey((prev) => prev + 1);
    soundFx.playSketchGrid();
  }, []);

  const handleCellClick = (index: number) => {
    if (gameOver || boardRef.current[index] || botThinking) return;
    if (mode === 'bot' && turn !== 'X') return;
    placeMark(index, turn);
  };

  const handleUndo = () => {
    if (history.length === 0 || gameOver || botThinking) return;
    const steps = mode === 'bot' && history.length >= 2 ? 2 : 1;
    const nextHistory = history.slice(0, history.length - steps);
    const removed = history.slice(history.length - steps);
    const nextBoard = [...boardRef.current];
    removed.forEach((idx) => {
      nextBoard[idx] = '';
    });
    boardRef.current = nextBoard;
    setBoard(nextBoard);
    setHistory(nextHistory);
    setTurn(nextHistory.length % 2 === 0 ? 'X' : 'O');
  };

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    resetRound();
  };

  const handleDifficultyChange = (nextDifficulty: Difficulty) => {
    if (nextDifficulty === difficulty) return;
    setDifficulty(nextDifficulty);
    resetRound();
  };

  const handleResetScores = () => {
    setScores(DEFAULT_SCORES);
    resetRound();
  };

  // Export live forehead board composited over the clean photo as PNG
  const handleSnapshot = async () => {
    try {
      setSavingSnap(true);
      setSnapError(null);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = BASE_PHOTO_SRC;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 768;
      canvas.height = img.naturalHeight || 1376;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Position & tilt matching the on-screen forehead overlay
      const boardW = canvas.width * 0.44;
      const cx = canvas.width * 0.485;
      const cy = canvas.height * 0.475;
      const scale = boardW / 300;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-5.2 * Math.PI) / 180);
      ctx.scale(scale, scale);
      ctx.translate(-150, -150);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = ink.stroke;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4.6;

      GRID_PATHS.forEach((p) => {
        ctx.stroke(new Path2D(p.d));
      });

      boardRef.current.forEach((mark, idx) => {
        if (!mark) return;
        const pos = cellCenter(idx);
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.lineWidth = 5.4;
        if (mark === 'X') {
          X_PATHS[idx].forEach((d) => ctx.stroke(new Path2D(d)));
        } else {
          ctx.stroke(new Path2D(O_PATHS[idx]));
        }
        ctx.restore();
      });

      if (winInfo) {
        ctx.strokeStyle = ink.winStroke;
        ctx.lineWidth = 6.2;
        ctx.globalAlpha = 0.92;
        ctx.stroke(new Path2D(WIN_SLASH_PATHS[winInfo.lineIndex]));
      }

      ctx.restore();

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'forehead-xo-snapshot.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setSnapError('Could not save snapshot. Try again.');
    } finally {
      setSavingSnap(false);
    }
  };

  const statusText = useMemo(() => {
    if (winInfo) {
      if (mode === 'bot') {
        return winInfo.winner === 'X' ? 'You won!' : 'Bot won!';
      }
      return `Player ${winInfo.winner} wins!`;
    }
    if (isDraw) return "It's a draw!";
    if (botThinking) return 'Bot is drawing O';
    if (mode === 'bot') {
      return turn === 'X' ? 'Your turn — tap a square' : 'Bot turn';
    }
    return `Player ${turn} — tap a square`;
  }, [winInfo, isDraw, botThinking, mode, turn]);

  return (
    <div className="flex min-h-screen flex-col bg-[#121210] text-[#F4F2EE]">
      {/* Minimal 3-Zone Game Top Bar */}
      <header className="border-b border-white/10 bg-[#161613]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="font-display text-base font-semibold tracking-tight text-[#F4F2EE] whitespace-nowrap shrink-0">
            Forehead XO
          </span>

          <div className="flex items-center gap-4 text-xs tabular-nums text-[#C9C6BE] sm:text-sm">
            <span className="whitespace-nowrap shrink-0">
              <strong className="font-semibold text-[#F4F2EE]">X</strong> {scores.X}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="whitespace-nowrap shrink-0">
              <strong className="font-semibold text-[#F4F2EE]">Draws</strong> {scores.draws}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span className="whitespace-nowrap shrink-0">
              <strong className="font-semibold text-[#F4F2EE]">O</strong> {scores.O}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundOn((prev) => !prev)}
              aria-label={soundOn ? 'Mute sound effects' : 'Unmute sound effects'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-[#E8E5DE] cursor-pointer transition-colors duration-150 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {soundOn ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={resetRound}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F4F2EE] px-3.5 text-xs font-semibold text-[#141412] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Game</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Playable Forehead Stage */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 px-4 py-4 sm:gap-5 sm:py-5 lg:flex-row lg:items-center lg:justify-center lg:gap-10">
        {/* Interactive Portrait Game Board */}
        <div className="relative flex w-full justify-center lg:w-auto">
          <div className="relative aspect-[9/16] h-[calc(100svh-180px)] min-h-[470px] max-h-[760px] max-w-full overflow-hidden rounded-2xl border border-white/12 bg-[#1D1C19] shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
            {baseFailed ? (
              <div className="flex h-full w-full items-center justify-center bg-[#2A2420] p-6 text-center text-sm text-[#D6CFC7]">
                Forehead portrait unavailable
              </div>
            ) : (
              <img
                src={BASE_PHOTO_SRC}
                alt="Woman smiling with bare forehead ready for Tic-Tac-Toe"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setBaseFailed(true)}
                className="h-full w-full select-none object-cover object-center"
              />
            )}

            {/* Confetti celebration overlay when someone wins */}
            {confetti.length > 0 && (
              <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                {confetti.map((piece) => (
                  <span
                    key={`${roundKey}-${piece.id}`}
                    className="confetti-piece absolute top-0 font-display font-bold select-none"
                    style={
                      {
                        left: piece.left,
                        color: piece.color,
                        fontSize: `${piece.size}px`,
                        '--drift-x': piece.driftX,
                        '--spin-deg': piece.spinDeg,
                        '--fall-dur': piece.dur,
                        '--fall-delay': piece.delay,
                      } as React.CSSProperties
                    }
                  >
                    {piece.symbol === 'dot' ? '●' : piece.symbol}
                  </span>
                ))}
              </div>
            )}

            {/* Realistic Ink-On-Skin SVG Layer (sibling of <img> with mix-blend-mode: multiply) */}
            <div
              key={`ink-${roundKey}`}
              className={`pointer-events-none absolute left-[48.5%] top-[47.5%] z-10 aspect-square w-[44%] ${
                isDraw ? 'board-shake' : ''
              }`}
              style={{
                transform: BOARD_TRANSFORM,
                transformOrigin: 'center center',
                mixBlendMode: 'multiply',
              }}
              aria-hidden="true"
            >
              <svg viewBox="0 0 300 300" className="h-full w-full overflow-visible">
                <defs>
                  <filter id="marker-bleed" x="-12%" y="-12%" width="124%" height="124%">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.09"
                      numOctaves="2"
                      result="noise"
                    />
                    <feDisplacementMap
                      in="SourceGraphic"
                      in2="noise"
                      scale="1.8"
                      xChannelSelector="R"
                      yChannelSelector="G"
                      result="displaced"
                    />
                    <feGaussianBlur in="displaced" stdDeviation="0.45" />
                  </filter>
                </defs>

                <g filter="url(#marker-bleed)" strokeLinecap="round" strokeLinejoin="round" fill="none">
                  {/* Animated Grid Lines */}
                  {GRID_PATHS.map((line, idx) => (
                    <path
                      key={idx}
                      d={line.d}
                      pathLength={100}
                      stroke={ink.stroke}
                      strokeOpacity="0.82"
                      strokeWidth="4.6"
                      className="marker-stroke"
                      style={
                        {
                          '--draw-dur': `${line.duration}s`,
                          '--draw-delay': `${line.delay}s`,
                        } as React.CSSProperties
                      }
                    />
                  ))}

                  {/* Ghost Hover Preview (outer <g> positions, inner <g> animates scale/opacity) */}
                  {hoveredCell !== null &&
                    !board[hoveredCell] &&
                    !gameOver &&
                    !botThinking &&
                    (mode === 'pvp' || turn === 'X') && (
                      <g
                        transform={`translate(${cellCenter(hoveredCell).x} ${cellCenter(hoveredCell).y})`}
                      >
                        <g className="pen-hover">
                          {turn === 'X' ? (
                            X_PATHS[hoveredCell].map((d, i) => (
                              <path key={i} d={d} stroke={ink.stroke} strokeWidth="5" />
                            ))
                          ) : (
                            <path d={O_PATHS[hoveredCell]} stroke={ink.stroke} strokeWidth="5" />
                          )}
                        </g>
                      </g>
                    )}

                  {/* Drawn X & O Symbols */}
                  {board.map((mark, idx) => {
                    if (!mark) return null;
                    const pos = cellCenter(idx);
                    const isWinningCell = Boolean(winInfo?.line.includes(idx));
                    return (
                      <g
                        key={`${roundKey}-mark-${idx}-${mark}`}
                        transform={`translate(${pos.x} ${pos.y})`}
                      >
                        <g className={isWinningCell ? 'win-pulse' : 'ink-pop'}>
                          {mark === 'X' ? (
                            X_PATHS[idx].map((d, strokeIdx) => (
                              <path
                                key={strokeIdx}
                                d={d}
                                pathLength={100}
                                stroke={ink.stroke}
                                strokeOpacity="0.88"
                                strokeWidth="5.4"
                                className="marker-stroke"
                                style={
                                  {
                                    '--draw-dur': '0.16s',
                                    '--draw-delay': strokeIdx === 0 ? '0s' : '0.11s',
                                  } as React.CSSProperties
                                }
                              />
                            ))
                          ) : (
                            <path
                              d={O_PATHS[idx]}
                              pathLength={100}
                              stroke={ink.stroke}
                              strokeOpacity="0.88"
                              strokeWidth="5.4"
                              className="marker-stroke"
                              style={
                                {
                                  '--draw-dur': '0.28s',
                                  '--draw-delay': '0s',
                                } as React.CSSProperties
                              }
                            />
                          )}
                        </g>
                      </g>
                    );
                  })}

                  {/* Animated Winning Strike-Through Line */}
                  {winInfo && (
                    <path
                      d={WIN_SLASH_PATHS[winInfo.lineIndex]}
                      pathLength={100}
                      stroke={ink.winStroke}
                      strokeWidth="6.4"
                      className="win-slash"
                    />
                  )}
                </g>
              </svg>
            </div>

            {/* Separate Clickable 3x3 Hit Grid + Ripples (unblended for crisp focus rings) */}
            <div
              className="absolute left-[48.5%] top-[47.5%] z-10 grid aspect-square w-[44%] grid-cols-3 grid-rows-3"
              style={{
                transform: BOARD_TRANSFORM,
                transformOrigin: 'center center',
              }}
            >
              {board.map((cell, idx) => {
                const disabled =
                  Boolean(cell) || gameOver || botThinking || (mode === 'bot' && turn !== 'X');
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCellClick(idx)}
                    onMouseEnter={() => setHoveredCell(idx)}
                    onMouseLeave={() => setHoveredCell((prev) => (prev === idx ? null : prev))}
                    disabled={disabled}
                    aria-label={
                      cell
                        ? `Square ${idx + 1}, ${cell}`
                        : `Place ${turn} on forehead square ${idx + 1}`
                    }
                    className={`relative h-full w-full bg-transparent focus-visible:outline-2 focus-visible:outline-white/80 focus-visible:-outline-offset-2 ${
                      disabled ? 'cursor-default' : 'cursor-crosshair'
                    }`}
                  >
                    {ripples
                      .filter((r) => r.cell === idx)
                      .map((r) => (
                        <span
                          key={r.id}
                          className="tap-ripple pointer-events-none absolute top-1/2 left-1/2 h-10 w-10 rounded-full border-2 border-[#161412]/45"
                        />
                      ))}
                  </button>
                );
              })}
            </div>

            {/* Subtle Bottom HUD Status Overlay (never obscures forehead or smile) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-4 pt-12 pb-3.5">
              <div className="pointer-events-auto flex items-center gap-2.5">
                <span className="text-sm font-medium tracking-tight text-white drop-shadow-sm">
                  {statusText}
                </span>
                {botThinking && (
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="think-dot h-1.5 w-1.5 rounded-full bg-white" />
                    <span
                      className="think-dot h-1.5 w-1.5 rounded-full bg-white"
                      style={{ animationDelay: '0.15s' }}
                    />
                    <span
                      className="think-dot h-1.5 w-1.5 rounded-full bg-white"
                      style={{ animationDelay: '0.3s' }}
                    />
                  </span>
                )}
              </div>

              {gameOver && (
                <button
                  type="button"
                  onClick={resetRound}
                  className="banner-rise pointer-events-auto inline-flex h-10 items-center gap-2 rounded-lg bg-[#F4F2EE] px-5 text-sm font-semibold text-[#141412] shadow-lg cursor-pointer transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Play Again</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact Side Controls */}
        <aside className="flex w-full max-w-[360px] flex-col gap-5 rounded-2xl border border-white/10 bg-[#1A1A17] p-5 lg:w-[290px]">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[#A9A59B]">Mode</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/6 p-1">
              <button
                type="button"
                onClick={() => handleModeChange('bot')}
                className={`h-9 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                  mode === 'bot'
                    ? 'bg-[#F4F2EE] text-[#141412]'
                    : 'text-[#C9C6BE] hover:text-white'
                }`}
              >
                vs Bot
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('pvp')}
                className={`h-9 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                  mode === 'pvp'
                    ? 'bg-[#F4F2EE] text-[#141412]'
                    : 'text-[#C9C6BE] hover:text-white'
                }`}
              >
                2 Player
              </button>
            </div>
          </div>

          {mode === 'bot' && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#A9A59B]">Bot Level</span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/6 p-1">
                {(['easy', 'smart', 'hard'] as Difficulty[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handleDifficultyChange(level)}
                    className={`h-9 rounded-md text-xs font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                      difficulty === level
                        ? 'bg-[#F4F2EE] text-[#141412]'
                        : 'text-[#C9C6BE] hover:text-white'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[#A9A59B]">Marker Ink</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/6 p-1">
              {(['black', 'blue', 'red'] as InkColor[]).map((color) => {
                const style = INK_STYLES[color];
                const active = inkColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setInkColor(color)}
                    className={`inline-flex h-9 items-center justify-center gap-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                      active
                        ? 'bg-[#F4F2EE] text-[#141412]'
                        : 'text-[#C9C6BE] hover:text-white'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/25"
                      style={{ backgroundColor: style.swatch }}
                      aria-hidden="true"
                    />
                    <span>{style.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0 || gameOver || botThinking}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 text-sm font-medium text-[#F4F2EE] whitespace-nowrap cursor-pointer transition-colors duration-150 hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>Undo Move</span>
            </button>

            <button
              type="button"
              onClick={handleSnapshot}
              disabled={savingSnap}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 text-sm font-medium text-[#F4F2EE] whitespace-nowrap cursor-pointer transition-colors duration-150 hover:bg-white/12 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-white"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{savingSnap ? 'Saving...' : 'Save Snapshot'}</span>
            </button>

            {snapError && (
              <p role="alert" className="text-center text-xs text-[#FCA5A5]">
                {snapError}
              </p>
            )}

            <button
              type="button"
              onClick={handleResetScores}
              className="mt-1 h-8 w-full text-xs text-[#A9A59B] cursor-pointer transition-colors duration-150 hover:text-[#F4F2EE] focus-visible:outline-2 focus-visible:outline-white"
            >
              Reset Scoreboard
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}
