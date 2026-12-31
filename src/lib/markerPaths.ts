// Hand-drawn organic SVG paths in a 300x300 board coordinate space

export const GRID_PATHS: Array<{ d: string; delay: number; duration: number }> = [
  // Left vertical line
  { d: 'M 101 11 C 99 88, 103 175, 98 289', delay: 0.04, duration: 0.26 },
  // Right vertical line
  { d: 'M 199 9 C 203 95, 197 188, 202 287', delay: 0.18, duration: 0.26 },
  // Top horizontal line
  { d: 'M 10 100 C 98 97, 206 103, 291 98', delay: 0.34, duration: 0.26 },
  // Bottom horizontal line
  { d: 'M 12 201 C 102 204, 212 197, 289 202', delay: 0.48, duration: 0.26 },
];

// Slight unique variation per cell for authentic hand-sketched X strokes
export const X_PATHS: Array<[string, string]> = [
  ['M -22 -24 C -6 -7, 7 8, 23 22', 'M 21 -23 C 7 -7, -6 6, -24 23'],
  ['M -23 -22 C -8 -8, 9 7, 22 24', 'M 23 -21 C 8 -5, -7 7, -22 22'],
  ['M -21 -23 C -5 -6, 8 9, 23 23', 'M 22 -24 C 6 -8, -8 8, -23 21'],
  ['M -24 -21 C -7 -6, 6 8, 21 24', 'M 22 -22 C 7 -6, -9 6, -22 24'],
  ['M -22 -23 C -6 -9, 9 6, 24 22', 'M 23 -23 C 5 -7, -8 7, -23 23'],
  ['M -23 -24 C -5 -8, 8 7, 22 23', 'M 21 -22 C 6 -7, -7 9, -24 22'],
  ['M -22 -21 C -7 -5, 6 9, 23 23', 'M 24 -23 C 8 -6, -6 7, -21 24'],
  ['M -23 -22 C -6 -8, 7 6, 22 24', 'M 22 -24 C 7 -5, -9 8, -23 21'],
  ['M -21 -24 C -8 -7, 7 8, 23 22', 'M 23 -22 C 6 -8, -7 6, -22 23'],
];

// Slight unique variation per cell for authentic hand-sketched O loops
export const O_PATHS: string[] = [
  'M 2 -25 C 21 -24, 27 -7, 24 9 C 21 24, 7 28, -9 25 C -23 21, -27 6, -23 -10 C -19 -22, -6 -27, 6 -23',
  'M -3 -26 C 18 -26, 26 -10, 25 8 C 23 22, 9 27, -6 25 C -22 23, -27 8, -24 -8 C -21 -21, -10 -26, 4 -24',
  'M 1 -24 C 19 -25, 27 -9, 24 10 C 20 25, 5 28, -10 24 C -24 20, -26 4, -22 -11 C -18 -23, -7 -26, 5 -22',
  'M -1 -25 C 20 -24, 26 -6, 23 11 C 19 25, 6 27, -8 24 C -23 20, -27 5, -24 -9 C -20 -23, -9 -26, 3 -23',
  'M 3 -25 C 22 -22, 26 -8, 24 10 C 21 23, 6 27, -9 25 C -23 22, -26 7, -23 -9 C -19 -22, -7 -26, 6 -24',
  'M -2 -25 C 17 -26, 27 -11, 25 7 C 22 22, 8 28, -7 25 C -22 22, -27 6, -23 -10 C -19 -22, -8 -26, 3 -23',
  'M 1 -26 C 20 -23, 27 -7, 23 11 C 19 25, 4 27, -10 24 C -24 21, -26 5, -22 -10 C -18 -23, -5 -27, 6 -23',
  'M -1 -24 C 19 -25, 26 -8, 24 9 C 22 24, 7 27, -8 25 C -23 22, -27 8, -24 -9 C -21 -22, -9 -25, 4 -24',
  'M 2 -25 C 21 -24, 26 -9, 25 8 C 23 23, 8 28, -8 25 C -22 22, -26 6, -23 -10 C -20 -22, -7 -26, 5 -23',
];

// Winning strike-through slash paths matching WIN_LINES order
export const WIN_SLASH_PATHS: string[] = [
  'M 18 52 C 102 48, 198 53, 284 49', // row 0
  'M 16 151 C 106 148, 196 154, 285 150', // row 1
  'M 18 251 C 98 254, 200 248, 284 252', // row 2
  'M 52 16 C 48 102, 54 198, 49 286', // col 0
  'M 150 14 C 154 98, 148 196, 152 285', // col 1
  'M 251 16 C 247 104, 253 196, 249 285', // col 2
  'M 20 20 C 104 102, 194 196, 282 282', // diag \
  'M 282 20 C 198 102, 104 196, 20 282', // diag /
];

export function cellCenter(index: number): { x: number; y: number } {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}
